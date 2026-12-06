import XCTest
@testable import BallotWatch

/// The Bills tab's browse list reads Congress.gov first and the database copy
/// when Congress.gov is slow. Leaving the tab mid-load cancels the load; that
/// used to strand the tab on "Failed to load bills: cancelled".
@MainActor
final class BillsDeskModelTests: XCTestCase {

    private final class Calls {
        var live = 0
        var archive = 0
    }

    private func dbBill(_ id: String) -> Bill {
        Bill(
            id: id, title: "Clean Water Restoration Act", introducedAt: "2026-12-03",
            summary: nil, crsSummary: nil, policyArea: nil, sourceURL: nil,
            sponsorBioguideID: nil, sponsorName: nil, sponsorParty: nil,
            sponsorState: nil, legislativeStage: nil
        )
    }

    private func liveBill(_ number: Int) throws -> BillsCongressGov.ListBill {
        let json = """
        {"congress": 119, "type": "HR", "number": "\(number)",
         "title": "Clean Water Restoration Act", "introducedDate": "2026-12-03",
         "latestAction": {"actionDate": "2026-12-04", "text": "Referred to the Committee on Energy and Commerce."}}
        """
        return try JSONDecoder().decode(BillsCongressGov.ListBill.self, from: Data(json.utf8))
    }

    /// Congress.gov timing out is the case the database copy exists for: the
    /// tab shows it, with no error.
    func testSlowLiveListShowsTheDatabaseCopy() async {
        let calls = Calls()
        let model = BillsDeskModel(sources: .init(
            liveList: { _, _, _, _ in calls.live += 1; throw URLError(.timedOut) },
            sponsors: { _ in [] },
            archive: { congress, _, _, _ in
                calls.archive += 1
                XCTAssertEqual(congress, BillsFormat.congressMax)
                return [self.dbBill("119-hr-1")]
            }
        ))

        await model.loadIfNeeded()

        XCTAssertEqual(calls.live, 1)
        XCTAssertEqual(calls.archive, 1)
        XCTAssertNil(model.error)
        XCTAssertFalse(model.isLoading)
        XCTAssertEqual(model.items.map(\.id), ["119-hr-1"])
    }

    /// Switching tabs cancels the load. That is not an error, not a reason to
    /// fall back to the database, and not a reason to skip Congress.gov next
    /// time; the tab loads again when it reappears.
    func testCancelledLoadIsNotAnErrorAndLoadsAgainOnReturn() async throws {
        let calls = Calls()
        let bill = try liveBill(5)
        let model = BillsDeskModel(sources: .init(
            liveList: { _, _, _, _ in
                calls.live += 1
                if calls.live == 1 { throw URLError(.cancelled) }
                return [bill]
            },
            sponsors: { _ in [] },
            // The same cancelled task cancels this read too, which is how the
            // old code ended on "Failed to load bills: cancelled".
            archive: { _, _, _, _ in calls.archive += 1; throw URLError(.cancelled) }
        ))

        await model.loadIfNeeded()

        XCTAssertNil(model.error, "A cancelled load must not show \"Failed to load bills: cancelled\"")
        XCTAssertTrue(model.isLoading, "The spinner stays until the tab reappears and loads")
        XCTAssertTrue(model.items.isEmpty)
        XCTAssertEqual(calls.archive, 0)

        await model.loadIfNeeded()

        XCTAssertEqual(calls.live, 2, "The live list is tried again: a cancel is not a Congress.gov failure")
        XCTAssertNil(model.error)
        XCTAssertFalse(model.isLoading)
        XCTAssertEqual(model.items.map(\.id), ["119-hr-5"])
    }

    /// When the database copy fails too, the reader still gets the error and
    /// its Try Again button.
    func testFailureOfBothSourcesStillShowsTheError() async {
        let model = BillsDeskModel(sources: .init(
            liveList: { _, _, _, _ in throw URLError(.timedOut) },
            sponsors: { _ in [] },
            archive: { _, _, _, _ in throw URLError(.notConnectedToInternet) }
        ))

        await model.loadIfNeeded()

        XCTAssertNotNil(model.error)
        XCTAssertTrue(model.error?.hasPrefix("Failed to load bills") ?? false)
        XCTAssertFalse(model.isLoading)
    }
}
