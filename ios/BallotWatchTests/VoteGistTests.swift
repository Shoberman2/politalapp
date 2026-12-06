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

    private func resultVote(_ question: String?, _ yes: Int, _ no: Int, senate: Bool = false) -> ProfileVote {
        let id = senate ? "senate-119-1-6" : "house-119-2-339"
        let call = RollCall(id: id, billID: "119-hr-3495", question: question, description: nil, votedAt: nil, createdAt: nil)
        let stats = RollCallStats(rollCallID: id, demYea: yes, demNay: no, repYea: nil, repNay: nil, indYea: nil, indNay: nil)
        return ProfileVote(vote: row(nil).vote, call: call, stats: stats, fallbackTitle: nil)
    }

    func testFinalPassageAndResolutionNameTheMeasureInTheSheet() {
        for question in ["On Passage", "On Motion to Suspend the Rules and Pass, as Amended", "On the Conference Report"] {
            let item = resultVote(question, 300, 120)
            XCTAssertEqual(item.result, "Passed 300 to 120.", question)
            XCTAssertTrue(item.sheetSummary(member: "Bishop", party: .democrat).hasSuffix("The bill passed 300 to 120."), question)
        }
        let resolution = resultVote("On Agreeing to the Resolution", 237, 180)
        XCTAssertEqual(resolution.result, "Passed 237 to 180.")
        XCTAssertTrue(resolution.sheetSummary(member: "Bishop", party: .democrat).hasSuffix("The resolution passed 237 to 180."))
        XCTAssertEqual(resultVote("On Motion to Suspend the Rules and Pass", 237, 180).result, "Failed 237 to 180.")
        XCTAssertEqual(resultVote("Passage, Objections of the President To The Contrary Notwithstanding", 237, 180).result,
                       "Veto sustained 237 to 180.")
    }
    func testAmendmentResultNamesTheAmendmentInBothPlaces() {
        let item = resultVote("On Agreeing to the Amendment", 76, 350)
        XCTAssertEqual(item.result, "Amendment failed 76 to 350.")
        XCTAssertEqual(item.sheetSummary(member: "Bishop", party: .democrat), "Bishop voted against the amendment. It failed 76 to 350.")
    }
    func testRecommitResultNamesTheMotion() {
        let item = resultVote("On Motion to Recommit", 205, 218)
        XCTAssertEqual(item.result, "Motion to recommit failed 205 to 218.")
        XCTAssertEqual(item.sheetSummary(member: "Bishop", party: .democrat),
                       "Bishop voted against the motion to recommit. It failed 205 to 218.")
    }
    func testMotionToTableAnOverrideIsNotAVetoOverride() {
        let item = resultVote("On the Motion to Table the Veto Override", 220, 200)
        XCTAssertEqual(item.result, "Motion to table the veto override passed 220 to 200.")
    }
    func testClotureOnAnotherMotionStillNamesCloture() {
        let item = resultVote("On Cloture on the Motion to Proceed", 61, 35, senate: true)
        XCTAssertEqual(item.result, "Cloture invoked 61 to 35.")
        XCTAssertEqual(item.sheetSummary(member: "Sanders", party: .independent), "Sanders voted against ending debate. Cloture was invoked 61 to 35.")
        XCTAssertNil(resultVote("On the Cloture Motion", 55, 45, senate: true).result)
    }
    func testMissingOrUnrecognizedQuestionNeverClaimsTheBillFailed() {
        for question in [nil, "", "Unspecified question"] as [String?] {
            let item = resultVote(question, 76, 350)
            XCTAssertEqual(item.result, "This vote failed 76 to 350.")
            XCTAssertTrue(item.sheetSummary(member: "Bishop", party: .democrat).hasSuffix("This vote failed 76 to 350."))
        }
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
