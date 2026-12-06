import XCTest

final class MoreTests: SmokeTestCase {
    func test05_moreAndMethodology() throws {
        tapTab("More")

        XCTAssertTrue(
            app.staticTexts["The data"].waitForExistence(timeout: 15),
            "More screen missing data provenance"
        )
        capture("13-more")

        app.staticTexts["Methodology"].tap()
        XCTAssertTrue(
            app.staticTexts["Vote tallies"].waitForExistence(timeout: 10),
            "Methodology page did not open"
        )
        capture("14-methodology")
    }
}
