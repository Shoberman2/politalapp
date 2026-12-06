import XCTest

/// End-to-end smoke tests against the live backend.
///
/// These deliberately hit the real Supabase instance rather than a fixture:
/// the thing most likely to break in this app is a query shape drifting from
/// the schema, and a mocked test would never catch that. They assert on
/// structure ("a member row appeared") rather than on specific names or
/// counts, so they don't fail every time Congress votes.
class SmokeTestCase: XCTestCase {

    var app: XCUIApplication!

    var appearanceArguments: [String] { [] }

    override func setUpWithError() throws {
        continueAfterFailure = false
        app = XCUIApplication()
        // Saved location and watched bills persist across launches, so each
        // test starts from a clean slate rather than inheriting the last run's.
        app.launchArguments = ["--reset-state"] + appearanceArguments
        app.launch()
    }

    /// Screenshots are attached to the result bundle so the run can be
    /// reviewed visually, not just as pass/fail.
    func capture(_ name: String) {
        let shot = XCTAttachment(screenshot: app.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    func tapTab(_ name: String) {
        let tab = app.tabBars.buttons[name]
        XCTAssertTrue(tab.waitForExistence(timeout: 10), "Tab \(name) missing")
        tab.tap()
    }
}
