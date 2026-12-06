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

    /// Switching tabs cancels the tab's task. That is not an error, not a
    /// reason to fall back to the database, and not a reason to skip
    /// Congress.gov next time; the tab loads again when it reappears.
    func testCancelledLoadIsNotAnErrorAndLoadsAgainOnReturn() async throws {
        let calls = Calls()
        let bill = try liveBill(5)
        let model = BillsDeskModel(sources: .init(
            liveList: { _, _, _, _ in
                calls.live += 1
                // The first time, Congress.gov is still answering when the
                // reader leaves the tab.
                if calls.live == 1 { try await Task.sleep(for: .seconds(30)) }
                return [bill]
            },
            sponsors: { _ in [] },
            // A cancelled task fails this read at once, as URLSession does.
            archive: { _, _, _, _ in calls.archive += 1; try Task.checkCancellation(); return [] }
        ))

        let tab = Task { await model.loadIfNeeded() }
        tab.cancel()
        await tab.value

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

    /// Leaving the tab while the sponsor bylines load is a cancel too: the
    /// list is not kept without bylines, and the tab loads again on return.
    func testCancelDuringSponsorReadLoadsAgainOnReturn() async throws {
        let calls = Calls()
        let bill = try liveBill(5)
        let model = BillsDeskModel(sources: .init(
            liveList: { _, _, _, _ in calls.live += 1; return [bill] },
            sponsors: { _ in try Task.checkCancellation(); return [] },
            archive: { _, _, _, _ in calls.archive += 1; return [] }
        ))

        let tab = Task { await model.loadIfNeeded() }
        tab.cancel()
        await tab.value

        XCTAssertTrue(model.items.isEmpty)
        XCTAssertTrue(model.isLoading)
        XCTAssertNil(model.error)
        XCTAssertEqual(calls.archive, 0)

        await model.loadIfNeeded()

        XCTAssertEqual(calls.live, 2)
        XCTAssertEqual(model.items.map(\.id), ["119-hr-5"])
        XCTAssertFalse(model.isLoading)
    }

    /// Pull to refresh swaps the list for the spinner, and SwiftUI cancels a
    /// `.refreshable` action whose view goes away. The reload still finishes.
    func testRefreshFinishesWhenItsTaskIsCancelled() async throws {
        let calls = Calls()
        let first = try liveBill(5)
        let second = try liveBill(6)
        let model = BillsDeskModel(sources: .init(
            liveList: { _, _, _, _ in
                calls.live += 1
                try Task.checkCancellation()
                return calls.live == 1 ? [first] : [second]
            },
            sponsors: { _ in [] },
            archive: { _, _, _, _ in calls.archive += 1; try Task.checkCancellation(); return [] }
        ))
        await model.loadIfNeeded()
        XCTAssertEqual(model.items.map(\.id), ["119-hr-5"])

        let pull = Task { await model.refresh() }
        pull.cancel()
        await pull.value

        XCTAssertEqual(model.items.map(\.id), ["119-hr-6"])
        XCTAssertNil(model.error)
        XCTAssertFalse(model.isLoading)
    }

    /// A URLError.cancelled that does not come from a cancelled task (a
    /// cancelled sign-in challenge on public Wi-Fi) is a failure like any
    /// other: the database copy shows.
    func testCancelledURLErrorOutsideACancelledTaskShowsTheDatabaseCopy() async {
        let model = BillsDeskModel(sources: .init(
            liveList: { _, _, _, _ in throw URLError(.cancelled) },
            sponsors: { _ in [] },
            archive: { _, _, _, _ in [self.dbBill("119-hr-2")] }
        ))

        await model.loadIfNeeded()

        XCTAssertNil(model.error)
        XCTAssertFalse(model.isLoading)
        XCTAssertEqual(model.items.map(\.id), ["119-hr-2"])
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
