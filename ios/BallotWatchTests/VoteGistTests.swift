import XCTest
@testable import BallotWatch

@MainActor
final class VoteGistTests: XCTestCase {
    private func row(_ billID: String?) -> ProfileVote {
        let vote = BallotWatchAPI.VoteWithBill(politicianID: "B000490", billID: billID, rollCallID: "house-119-2-339",
                                               positionRaw: "Nay", votedAt: "2026-12-03", sourceURL: nil, bill: nil)
        let call = RollCall(id: "house-119-2-339", billID: "119-hr-3495", question: "On Passage",
                            description: nil, votedAt: nil, createdAt: nil)
        return ProfileVote(vote: vote, call: call, stats: nil, fallbackTitle: "Supply Chain Act")
    }
    func testBillAndGistFollowTheRollCallWhenVoteHasNoBill() {
        XCTAssertEqual(row(nil).billID, "119-hr-3495")
        XCTAssertEqual(row(nil).title, "Supply Chain Act")
        XCTAssertEqual(row(nil).gist(cached: ["119-hr-3495": "Changes supply chain reporting."]), "Changes supply chain reporting.")
        XCTAssertEqual(row("119-hr-2").billID, "119-hr-2")
    }
    func testMissingExplanationLeavesGistEmpty() {
        XCTAssertNil(row(nil).gist(cached: [:]))
    }
    func testMotionUsesItsSubjectAndGlossaryWithoutABill() {
        let call = RollCall(id: "senate-119-2-293", billID: nil, question: "On the Cloture Motion",
                            description: "Motion to Invoke Cloture: S. Res. 979; An executive resolution on nominations.",
                            votedAt: nil, createdAt: nil)
        let vote = ProfileVote(vote: row(nil).vote, call: call, stats: nil, fallbackTitle: nil)
        XCTAssertNil(vote.billID)
        XCTAssertEqual(vote.title, "Motion to Invoke Cloture: S. Res. 979")
        XCTAssertEqual(vote.gist(cached: [:]), Glossary.entry("cloture")!.def + " An executive resolution on nominations.")
    }

    func testVisibleBillsUseOneBatchIncludingRepeatsAndMisses() async {
        var requests: [[String]] = []
        let gists = VoteGists(batch: { ids in
            requests.append(ids)
            return ["119-hr-3495": "Changes supply chain reporting."]
        })
        await gists.loadVisible(["119-hr-3495", "119-hr-2", "119-hr-3495"])
        await gists.loadVisible(["119-hr-3495", "119-hr-2"])
        XCTAssertEqual(requests, [["119-hr-2", "119-hr-3495"]])
        XCTAssertNil(gists.summaries["119-hr-2"])
    }
    func testSheetWaitsForTheVisibleBatchBeforeCallingExplain() async {
        var finish: CheckedContinuation<[String: String], Never>?
        var singles = 0
        let started = expectation(description: "Visible cache read started")
        let gists = VoteGists(batch: { _ in
            await withCheckedContinuation { finish = $0; started.fulfill() }
        },
                              explain: { _ in singles += 1; return .failed })
        let rows = Task { await gists.loadVisible(["119-hr-3495"]) }
        await fulfillment(of: [started], timeout: 5)
        let tap = Task { await gists.opened(billID: "119-hr-3495") }
        await Task.yield()
        finish?.resume(returning: ["119-hr-3495": "Changes supply chain reporting."])
        await rows.value
        await tap.value
        XCTAssertEqual(singles, 0)
        XCTAssertNotNil(gists.summaries["119-hr-3495"])
    }

    func testOnlyOpeningAnUncachedBillSheetCanRequestOneExplanation() async {
        var calls = 0
        func fetch(_ id: String) async -> BallotWatchAPI.PlainEnglishResult { calls += 1; return .noSource }
        let gists = VoteGists(batch: { _ in ["119-hr-2": "A description."] }, explain: fetch)
        await gists.loadVisible(["119-hr-3495", "119-hr-2"])
        XCTAssertEqual(calls, 0)
        await gists.opened(billID: nil)
        await gists.opened(billID: "119-hr-2")
        XCTAssertEqual(calls, 0)
        await gists.opened(billID: "119-hr-3495")
        await gists.opened(billID: "119-hr-3495")
        XCTAssertEqual(calls, 1)
        XCTAssertEqual(gists.sheetResults["119-hr-3495"], .noSource)
    }
}
