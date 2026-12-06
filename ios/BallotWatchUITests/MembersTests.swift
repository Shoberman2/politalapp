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

        let first = app.buttons.matching(identifier: "profileVote").firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 45), "Recent votes did not load")
        XCTAssertTrue(first.isHittable, "The first vote should be on the first screen")
        XCTAssertTrue(app.staticTexts["Recent Votes"].exists)
        capture("11-politician-detail")
        let filters = app.segmentedControls.firstMatch
        filters.buttons["Against their party"].tap()
        XCTAssertTrue(first.exists)
        filters.buttons["All"].tap()

        XCTAssertTrue(app.staticTexts["Liberal-aligned voting record"].waitForExistence(timeout: 30))
        XCTAssertTrue(app.staticTexts["Close Votes With Their Party"].exists)
        XCTAssertTrue(app.staticTexts["Close Votes Against Their Party"].exists)
        let finance = app.buttons["profileFinance"]
        XCTAssertTrue(finance.waitForExistence(timeout: 60), "Current FEC cycle did not load")
        XCTAssertTrue(finance.label.contains("$"))
        first.tap()
        XCTAssertTrue(app.staticTexts["How It Split"].waitForExistence(timeout: 15))
        capture("12-vote-sheet")
        let openBill = app.buttons["Open Bill"]
        if openBill.exists {
            openBill.tap()
            XCTAssertTrue(app.descendants(matching: .any).matching(
                NSPredicate(format: "identifier IN %@", ["billExplanation", "billExplanationLoading"])
            ).firstMatch.waitForExistence(timeout: 20))
            app.navigationBars.buttons.firstMatch.tap()
            XCTAssertTrue(first.waitForExistence(timeout: 15))
            first.tap()
        }
        let roll = app.buttons["See every vote"]
        XCTAssertTrue(roll.exists)
        roll.tap()
        XCTAssertTrue(app.staticTexts["How each member voted"].waitForExistence(timeout: 20))
    }
}
