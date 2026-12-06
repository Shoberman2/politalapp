import XCTest

final class MembersTests: SmokeTestCase {
    func test04_membersAndDetail() throws {
        tapTab("Members")

        // The system search bar under the large title.
        let search = app.searchFields.firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 25), "Members screen never loaded")
        capture("09-members-list")
        app.swipeUp()
        capture("09b-members-cards")
        app.swipeDown()
        app.swipeDown()

        search.tap()
        search.typeText("Ocasio-Cortez")
        let member = app.buttons.matching(
            NSPredicate(format: "label CONTAINS[c] 'Ocasio-Cortez'")
        ).firstMatch
        XCTAssertTrue(
            member.waitForExistence(timeout: 15),
            "Member search did not return Alexandria Ocasio-Cortez"
        )
        capture("10-members-search")

        member.tap()

        // Voting history and the evidence-bounded ideology estimate belong at
        // the top of the profile, before the long vote list.
        XCTAssertTrue(
            app.staticTexts["VOTING HISTORY · AT A GLANCE"].waitForExistence(timeout: 25),
            "Politician detail never rendered the top voting summary"
        )
        XCTAssertTrue(
            app.staticTexts["Liberal-aligned voting record"].waitForExistence(timeout: 25),
            "Voteview analysis did not load"
        )
        capture("11-politician-detail")

        // Campaign finance is loaded directly from the current OpenFEC cycle.
        let financeLabel = app.staticTexts.matching(
            NSPredicate(format: "label BEGINSWITH 'CAMPAIGN FINANCE'")
        ).firstMatch
        XCTAssertTrue(financeLabel.waitForExistence(timeout: 30), "Campaign finance section never rendered")
        XCTAssertTrue(
            app.staticTexts["CAMPAIGN FINANCE · 2026 CYCLE"].waitForExistence(timeout: 30),
            "Current FEC cycle did not load"
        )
        let nonZeroCurrency = app.staticTexts.matching(
            NSPredicate(format: "label BEGINSWITH '$' AND label != '$0'")
        ).firstMatch
        XCTAssertTrue(nonZeroCurrency.waitForExistence(timeout: 30), "FEC totals stayed empty")

        // Walk the profile top to bottom for visual review.
        for index in 0..<8 {
            app.swipeUp()
            capture(String(format: "11-detail-%02d", index))
        }
        capture("12-politician-finance")

        // Record-based voting pattern analysis runs on the loaded record.
        let analyze = app.buttons["Analyze voting patterns"]
        for _ in 0..<12 where !analyze.isHittable { app.swipeDown() }
        if analyze.isHittable {
            analyze.tap()
            XCTAssertTrue(app.staticTexts["Notable Votes"].waitForExistence(timeout: 10), "Analysis did not render")
            capture("12b-politician-analysis")
            app.swipeUp()
            capture("12c-politician-analysis-notable")
        }

        // "Record in 60 seconds" opens the record card.
        let record = app.buttons["Record in 60 seconds"]
        for _ in 0..<12 where !record.isHittable { app.swipeDown() }
        record.tap()
        XCTAssertTrue(
            app.staticTexts.matching(NSPredicate(format: "label ENDSWITH 'MOST RECENT RECORDED VOTES'"))
                .firstMatch.waitForExistence(timeout: 25),
            "Record card did not load its votes"
        )
        capture("13-record")
        app.swipeUp()
        capture("13b-record-votes")
        app.swipeUp()
        app.swipeUp()
        capture("13c-record-foot")
    }
}
