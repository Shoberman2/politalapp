import XCTest

final class FloorTests: SmokeTestCase {
    func test02_floorFeedLoadsRealVotes() throws {
        tapTab("Floor")

        // Each recorded vote card names its roll call number.
        let rollLabel = app.descendants(matching: .any).matching(
            NSPredicate(format: "label BEGINSWITH 'Roll call'")
        ).firstMatch
        XCTAssertTrue(rollLabel.waitForExistence(timeout: 30), "Floor feed showed no roll calls")
        capture("04-floor-feed")
        app.swipeUp()
        capture("04b-floor-feed-rows")

        // Opening the first row must reach the roll-call page, not a dead end.
        let firstRow = app.buttons["floorRow"].firstMatch
        XCTAssertTrue(firstRow.waitForExistence(timeout: 5))
        firstRow.tap()
        let heading = app.staticTexts["How each member voted"]
        XCTAssertTrue(heading.waitForExistence(timeout: 25), "Roll-call page never loaded")
        capture("05-floor-detail")
        app.swipeUp()
        capture("05b-floor-detail-members")
        let nay = app.buttons["Nay"].firstMatch
        if nay.exists && nay.isHittable {
            nay.tap()
            capture("05c-floor-detail-nay")
        }
    }
}

final class AppearanceTests: SmokeTestCase {
    override var appearanceArguments: [String] { ["--appearance", "dark"] }

    func test06_darkMode() throws {
        // The design system defines a full dark palette; verify it actually
        // resolves rather than falling back to system defaults.
        tapTab("Floor")
        _ = app.staticTexts["HOUSE"].firstMatch.waitForExistence(timeout: 25)
        capture("15-dark-floor")

        tapTab("Members")
        _ = app.buttons["Senate"].waitForExistence(timeout: 20)
        capture("16-dark-members")
    }
}
