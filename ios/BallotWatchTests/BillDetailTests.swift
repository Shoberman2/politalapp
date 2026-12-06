import XCTest
@testable import BallotWatch

/// The bill page shows what the database has once Congress.gov runs past
/// its budget, and fills in Congress.gov's sections as they arrive. It used
/// to wait for every Congress.gov read, 15 seconds or more when uncached.
@MainActor
final class BillDetailModelTests: XCTestCase {

    private final class Calls {
        var bill = 0
        var detail = 0
    }

    private func decode<T: Decodable>(_ type: T.Type, _ json: String) throws -> T {
        try JSONDecoder().decode(T.self, from: Data(json.utf8))
    }

    private func dbBill(
        stage: String? = "referred",
        crsSummary: String? = "<p>Restores protections for wetlands and streams.</p>"
    ) -> Bill {
        Bill(
            id: "119-hr-5", title: "Clean Water Restoration Act", introducedAt: "2026-12-03",
            summary: nil, crsSummary: crsSummary,
            policyArea: "Environmental Protection", sourceURL: nil,
            sponsorBioguideID: "P000197", sponsorName: "Rep. Pelosi, Nancy [D-CA-11]",
            sponsorParty: "D", sponsorState: "CA", legislativeStage: stage
        )
    }

    private func detail() throws -> BillsCongressGov.Detail {
        try decode(BillsCongressGov.Detail.self, """
        {"title": "Clean Water Restoration Act", "introducedDate": "2026-12-03",
         "latestAction": {"actionDate": "2026-12-04", "text": "Passed House by voice vote."},
         "policyArea": {"name": "Environmental Protection"},
         "legislationUrl": "https://www.congress.gov/bill/119th-congress/house-bill/5"}
        """)
    }

    private func actions() throws -> [BillsCongressGov.Action] {
        try decode([BillsCongressGov.Action].self, """
        [{"actionDate": "2026-12-04", "text": "Passed House by voice vote.", "actionCode": "H38310"}]
        """)
    }

    /// Congress.gov answers after `delay`; the database answers at once.
    private func sources(
        calls: Calls = Calls(),
        congressGovDelay: Duration,
        db: Bill? = nil,
        rollCalls: [RollCall] = [],
        stats: [RollCallStats] = []
    ) throws -> BillDetailSources {
        let detail = try detail()
        let actions = try actions()
        let db = db ?? dbBill()
        func slow<T>(_ value: T) async throws -> T {
            try await Task.sleep(for: congressGovDelay)
            return value
        }
        return BillDetailSources(
            bill: { _ in calls.bill += 1; return db },
            detail: { _ in calls.detail += 1; return try await slow(detail) },
            summaries: { _ in try await slow([]) },
            actions: { _ in try await slow(actions) },
            cosponsors: { _ in try await slow([]) },
            committees: { _ in try await slow([]) },
            textVersions: { _ in try await slow([]) },
            rollCalls: { _ in rollCalls },
            routings: { _ in [] },
            rollCallStats: { _ in stats },
            plainEnglish: { _ in nil }
        )
    }

    private func waitForPage(_ model: BillDetailModel) async {
        for _ in 0..<300 where model.page == nil { try? await Task.sleep(for: .milliseconds(10)) }
    }

    /// Congress.gov is slow: the database copy shows within the budget, with
    /// the stage the ETL stored, and Congress.gov's sections arrive after.
    func testSlowCongressGovShowsTheDatabaseCopyFirst() async throws {
        let model = BillDetailModel(
            billID: "119-hr-5",
            sources: try sources(congressGovDelay: .milliseconds(600)),
            budget: .milliseconds(50)
        )

        let visit = Task { await model.loadIfNeeded() }
        await waitForPage(model)

        let first = try XCTUnwrap(model.page, "The page shows before Congress.gov answers")
        XCTAssertFalse(model.isLoading)
        XCTAssertTrue(first.isFallback)
        XCTAssertEqual(first.title, "Clean Water Restoration Act")
        XCTAssertEqual(first.status, .committee, "The database's stage, not \"In Progress\"")
        XCTAssertEqual(first.summaryParagraphs.first, "Restores protections for wetlands and streams.")
        XCTAssertTrue(first.actions.isEmpty)

        await visit.value

        let full = try XCTUnwrap(model.page)
        XCTAssertFalse(full.isFallback)
        XCTAssertEqual(full.status, .passedHouse)
        XCTAssertEqual(full.actions.count, 1)
        XCTAssertNil(model.errorMessage)
    }

    /// When Congress.gov is quick, the page waits for it and shows it whole.
    func testFastCongressGovShowsTheWholePageAtOnce() async throws {
        let model = BillDetailModel(
            billID: "119-hr-5",
            sources: try sources(congressGovDelay: .zero),
            budget: .seconds(30)
        )

        await model.loadIfNeeded()

        let page = try XCTUnwrap(model.page)
        XCTAssertFalse(page.isFallback)
        XCTAssertEqual(page.actions.count, 1)
        XCTAssertFalse(model.isLoading)
    }

    /// The roll-call tallies are in the first page shown, so a link from a
    /// vote can scroll to its tally when the spinner goes away.
    func testTalliesArriveWithTheFirstPage() async throws {
        let call = try decode(RollCall.self, """
        {"id": "house-119-1-145", "bill_id": "119-hr-5", "question": "On Passage", "voted_at": "2026-12-04"}
        """)
        let stats = try decode(RollCallStats.self, """
        {"roll_call_id": "house-119-1-145", "dem_yea": 200, "dem_nay": 10, "rep_yea": 20, "rep_nay": 190, "ind_yea": 0, "ind_nay": 0}
        """)
        let model = BillDetailModel(
            billID: "119-hr-5",
            sources: try sources(congressGovDelay: .milliseconds(600), rollCalls: [call], stats: [stats]),
            budget: .milliseconds(50)
        )

        let visit = Task { await model.loadIfNeeded() }
        await waitForPage(model)

        XCTAssertNotNil(model.page)
        XCTAssertEqual(model.tallies.map(\.id), ["house-119-1-145"])
        visit.cancel()
        await visit.value
    }

    /// Leaving the page mid-load (or opening the sponsor over it) is not a
    /// failure: no error, and the page loads again when it reappears.
    func testLeavingMidLoadLoadsAgainOnReturn() async throws {
        let calls = Calls()
        let model = BillDetailModel(
            billID: "119-hr-5",
            sources: try sources(calls: calls, congressGovDelay: .milliseconds(200)),
            budget: .seconds(30)
        )

        let visit = Task { await model.loadIfNeeded() }
        for _ in 0..<1000 where calls.detail == 0 { await Task.yield() }
        visit.cancel()
        await visit.value

        XCTAssertNil(model.errorMessage, "A cancelled visit must not show \"Failed to load bill details\"")
        XCTAssertNil(model.page)
        XCTAssertTrue(model.isLoading)

        await model.loadIfNeeded()

        XCTAssertEqual(calls.detail, 2)
        XCTAssertNotNil(model.page)
        XCTAssertEqual(model.page?.actions.count, 1, "A cancelled read is asked again, not kept as an empty timeline")
        XCTAssertFalse(model.isLoading)
        XCTAssertNil(model.errorMessage)
    }

    /// Back from the sponsor before the left visit has wound down (one of
    /// its reads ignores cancellation): the return visit still loads.
    func testAQuickReturnLoadsWhileTheLeftVisitWindsDown() async throws {
        let calls = Calls()
        var stubs = try self.sources(calls: calls, congressGovDelay: .zero)
        let detail = try detail()
        stubs.detail = { _ in
            calls.detail += 1
            if calls.detail == 1 {
                await withCheckedContinuation { done in
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { done.resume() }
                }
            }
            return detail
        }
        let model = BillDetailModel(billID: "119-hr-5", sources: stubs, budget: .seconds(30))

        let left = Task { await model.loadIfNeeded() }
        for _ in 0..<1000 where calls.detail == 0 { await Task.yield() }
        left.cancel()

        await model.loadIfNeeded()

        XCTAssertEqual(calls.detail, 2)
        XCTAssertFalse(try XCTUnwrap(model.page).isFallback)
        XCTAssertFalse(model.isLoading)

        await left.value
        XCTAssertNotNil(model.page, "The left visit, winding down, must not clear the page")
        XCTAssertNil(model.errorMessage)
        XCTAssertFalse(model.isLoading)
    }

    /// The timeline showed, then the sponsor opened over the page. The
    /// return visit keeps it, and does not ask Congress.gov for it again
    /// (here that second read would have failed).
    func testAReturnVisitKeepsTheSectionsAlreadyShown() async throws {
        final class Count { var actions = 0; var cosponsors = 0 }
        let count = Count()
        var stubs = try self.sources(congressGovDelay: .zero)
        let actions = try actions()
        stubs.actions = { _ in
            count.actions += 1
            if count.actions > 1 { throw URLError(.timedOut) }
            return actions
        }
        stubs.cosponsors = { _ in
            count.cosponsors += 1
            if count.cosponsors == 1 { try await Task.sleep(for: .seconds(30)) }
            return []
        }
        let model = BillDetailModel(billID: "119-hr-5", sources: stubs, budget: .milliseconds(50))

        let left = Task { await model.loadIfNeeded() }
        await waitForPage(model)
        XCTAssertEqual(model.page?.actions.count, 1)
        left.cancel()
        await left.value

        await model.loadIfNeeded()

        XCTAssertEqual(model.page?.actions.count, 1, "The timeline already shown stays")
        XCTAssertEqual(count.actions, 1, "What arrived is not asked for again")
        XCTAssertEqual(count.cosponsors, 2)
        XCTAssertFalse(model.isLoading)
        XCTAssertNil(model.errorMessage)
    }

    /// No summary in the database, and Congress.gov's still on its way: the
    /// page says it is loading, not that Congress.gov never published one.
    func testThePartialPageSaysTheSummaryIsStillLoading() async throws {
        let model = BillDetailModel(
            billID: "119-hr-5",
            sources: try sources(congressGovDelay: .milliseconds(600), db: dbBill(crsSummary: nil)),
            budget: .milliseconds(50)
        )

        let visit = Task { await model.loadIfNeeded() }
        await waitForPage(model)

        let first = try XCTUnwrap(model.page)
        XCTAssertTrue(first.summaryPending)
        XCTAssertEqual(first.explanationParagraphs, ["The official summary is still loading from Congress.gov."])

        await visit.value

        let full = try XCTUnwrap(model.page)
        XCTAssertFalse(full.summaryPending)
        XCTAssertEqual(full.explanationParagraphs.first, "Congress.gov has not published an official summary for this bill yet.")
    }

    /// Neither source has the bill: the error shows.
    func testNoSourceShowsTheError() async throws {
        var stubs = try self.sources(congressGovDelay: .zero)
        stubs.bill = { _ in nil }
        stubs.detail = { _ in throw URLError(.timedOut) }
        let model = BillDetailModel(billID: "119-hr-5", sources: stubs, budget: .milliseconds(50))

        await model.loadIfNeeded()

        XCTAssertNil(model.page)
        XCTAssertEqual(model.errorMessage, "Failed to load bill details. Please try again.")
        XCTAssertFalse(model.isLoading)
    }
}

/// The database copy keeps a stage, not Congress.gov's latest-action text.
final class BillsStageStatusTests: XCTestCase {

    private func bill(_ id: String, stage: String?) -> Bill {
        Bill(
            id: id, title: "Clean Water Restoration Act", introducedAt: "2026-12-03",
            summary: nil, crsSummary: nil, policyArea: nil, sourceURL: nil,
            sponsorBioguideID: nil, sponsorName: nil, sponsorParty: nil,
            sponsorState: nil, legislativeStage: stage
        )
    }

    func testDatabaseRowsShowTheirStoredStage() {
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: "referred")).status.listLabel, "In Committee")
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: "subcommittee")).status, .committee)
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: "introduced")).status, .introduced)
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: "enacted")).status, .law)
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: "passed_both")).status, .both)
        // The stage says one chamber passed it, not which: the Senate
        // passing an amended House bill is "passed_one" too.
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: "passed_one")).status.listLabel, "Passed One Chamber")
        XCTAssertEqual(BillsListItem(bill: bill("119-s-12", stage: "passed_one")).status, .passedOne)
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: "floor")).status.listLabel, "Awaiting Floor Vote")
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: "dead")).status.listLabel, "Failed / Vetoed")
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: "unknown")).status, .progress)
        XCTAssertEqual(BillsListItem(bill: bill("119-hr-5", stage: nil)).status, .progress)
    }

    func testCongressGovRowsStillReadTheLatestAction() throws {
        let live = try JSONDecoder().decode(BillsCongressGov.ListBill.self, from: Data("""
        {"congress": 119, "type": "HR", "number": "5", "title": "Clean Water Restoration Act",
         "latestAction": {"actionDate": "2026-12-04", "text": "Became Public Law No: 119-60."}}
        """.utf8))
        XCTAssertEqual(try XCTUnwrap(BillsListItem(live: live, sponsor: nil)).status, .law)
    }
}

/// A new Congress convenes at noon on January 3 of odd years.
final class CurrentCongressTests: XCTestCase {

    private func date(_ iso: String) -> Date {
        ISO8601DateFormatter().date(from: iso)!
    }

    func testTheCongressNumberTurnsOverOnJanuaryThird() {
        XCTAssertEqual(FloorWeb.currentCongress(date("2026-12-06T12:00:00Z")), 119)
        XCTAssertEqual(FloorWeb.currentCongress(date("2027-01-02T23:00:00Z")), 119)
        XCTAssertEqual(FloorWeb.currentCongress(date("2027-01-03T12:00:00Z")), 120)
        XCTAssertEqual(FloorWeb.currentCongress(date("2028-06-01T12:00:00Z")), 120)
        XCTAssertEqual(FloorWeb.currentCongress(date("2029-01-03T12:00:00Z")), 121)
    }

    /// The Members tab used a fixed 119th. A member page marks the term they
    /// serve in now: the current Congress's open row, or the previous one's
    /// only in the first 60 days of a new Congress while its rows arrive.
    func testAMemberPageMarksTheTermServedNowAcrossTheChangeover() {
        // Today: only the 119th counts, exactly as with the old fixed number.
        let today = date("2026-12-06T12:00:00Z")
        XCTAssertEqual(MembersCongress.servingCongress(openTerms: [117, 118, 119], now: today), 119)
        // A member who left after the 118th, with an unclosed row: not current.
        XCTAssertNil(MembersCongress.servingCongress(openTerms: [117, 118], now: today))

        // Early in the 120th, before its rows arrive: the 119th row counts.
        let early = date("2027-01-20T12:00:00Z")
        XCTAssertEqual(MembersCongress.servingCongress(openTerms: [118, 119], now: early), 119)
        XCTAssertEqual(MembersCongress.servingCongress(openTerms: [119, 120], now: early), 120)
        XCTAssertNil(MembersCongress.servingCongress(openTerms: [118], now: early))

        // After 60 days a 119th row on its own no longer counts.
        let later = date("2027-03-15T12:00:00Z")
        XCTAssertNil(MembersCongress.servingCongress(openTerms: [119], now: later))
        XCTAssertEqual(MembersCongress.servingCongress(openTerms: [119, 120], now: later), 120)
    }

    /// Congress.gov can take a day or more to list a new Congress's members:
    /// the House lookup uses the previous Congress's list until it does.
    func testTheMemberLookupUsesThePreviousCongressUntilTheNewOneIsListed() async throws {
        var asked: [Int] = []
        let early = try await CongressAPI.latestListed(congress: 120) { congress -> [String] in
            asked.append(congress)
            return congress == 120 ? [] : ["P000197"]
        }
        XCTAssertEqual(early, ["P000197"])
        XCTAssertEqual(asked, [120, 119])

        asked = []
        let listed = try await CongressAPI.latestListed(congress: 120) { congress -> [String] in
            asked.append(congress)
            return ["S001234"]
        }
        XCTAssertEqual(listed, ["S001234"])
        XCTAssertEqual(asked, [120], "Once the new Congress is listed, the old one is not asked")
    }

    /// The Bills tab's default and the House lookup follow the date, not a
    /// number fixed in the code.
    func testBillsAndMemberLookupUseTodaysCongress() {
        let today = FloorWeb.currentCongress()
        XCTAssertEqual(BillsFormat.congressMax, today)
        XCTAssertEqual(CongressAPI.currentCongress, today)
    }
}
