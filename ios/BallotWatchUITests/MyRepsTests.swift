import XCTest

final class MyRepsTests: SmokeTestCase {
    func test01_myRepLookup() throws {
        // The first tab is the representative lookup, not a landing page:
        // with no saved address it opens on the form.
        let street = app.textFields["myRepStreet"]
        XCTAssertTrue(street.waitForExistence(timeout: 10))
        capture("01-myrep-form")

        // Dover, DE is at-large, so the lookup always resolves to one House
        // seat. (Montana is not at-large: two districts since 2023.)
        street.tap()
        street.typeText("411 Legislative Ave")
        let zip = app.textFields["myRepZip"]
        zip.tap()
        zip.typeText("19901")
        app.buttons["State, none"].tap()
        let delaware = app.buttons["DE"]
        XCTAssertTrue(delaware.waitForExistence(timeout: 5), "State menu did not open")
        delaware.tap()
        app.buttons["myRepFind"].tap()

        // The representative list replaces the form: House member, then the
        // two senators. Delaware's one at-large member must be named.
        XCTAssertTrue(
            app.staticTexts["Your Representatives"].waitForExistence(timeout: 25),
            "Representatives did not load"
        )
        XCTAssertTrue(
            app.staticTexts["HOUSE OF REPRESENTATIVES"].waitForExistence(timeout: 20),
            "House member missing"
        )
        XCTAssertTrue(app.buttons["myRepChangeAddress"].exists, "Address row missing")
        XCTAssertTrue(
            app.staticTexts["U.S. SENATE"].waitForExistence(timeout: 20),
            "Senators section missing"
        )
        capture("03-myrep-loaded")
        app.swipeUp(velocity: .slow)
        capture("03-myrep-loaded-scrolled")

        // Change reopens the form without losing the saved result.
        app.buttons["myRepChangeAddress"].tap()
        XCTAssertTrue(app.textFields["myRepStreet"].waitForExistence(timeout: 5))
        capture("03b-myrep-change")
    }
}
