import XCTest

final class BillsTests: SmokeTestCase {
    func test03_billsSearch() throws {
        tapTab("Bills")

        let firstBill = app.staticTexts.matching(
            NSPredicate(format: "label BEGINSWITH 'H.R.' OR label BEGINSWITH 'S.'")
        ).firstMatch
        XCTAssertTrue(firstBill.waitForExistence(timeout: 25), "Bills list stayed empty")
        capture("06-bills-list")

        // The system search bar under the large title.
        let search = app.searchFields.firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 5))
        search.tap()
        search.typeText("health")

        // Debounce is 350ms; give the query room on a cold connection.
        let results = app.staticTexts.matching(
            NSPredicate(format: "label BEGINSWITH 'H.R.' OR label BEGINSWITH 'S.'")
        ).firstMatch
        XCTAssertTrue(results.waitForExistence(timeout: 25), "Search returned nothing")
        capture("07-bills-search")

        results.tap()
        let explanation = app.descendants(matching: .any).matching(
            NSPredicate(format: "identifier IN %@", ["billExplanation", "billExplanationLoading"])
        ).firstMatch
        XCTAssertTrue(explanation.waitForExistence(timeout: 20), "Bill explanation or loading skeleton missing on arrival")
        XCTAssertTrue(explanation.frame.intersects(app.frame), "Explanation is below the initial viewport")
        capture("08-bill-detail")
    }

    func test07_plainEnglishTerms() throws {
        // A reader with no political background: the Bills tab says bills are
        // explained in plain English, and an ⓘ opens a definition.
        tapTab("Bills")
        XCTAssertTrue(
            app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'plain English'")).firstMatch
                .waitForExistence(timeout: 15),
            "Plain-English line missing on Bills"
        )
        let info = app.buttons["info-bill"]
        XCTAssertTrue(info.waitForExistence(timeout: 15), "Bill ⓘ missing")
        info.tap()
        let def = app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'A proposed law'")).firstMatch
        XCTAssertTrue(def.waitForExistence(timeout: 5), "Definition did not open")
        capture("17-info-term-bill")
        // A tap outside closes the bubble (the first tap is spent closing it).
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.78)).tap()
        XCTAssertTrue(def.waitForNonExistence(timeout: 5), "Definition did not close")

        tapTab("More")
        let glossary = app.buttons["moreGlossary"]
        XCTAssertTrue(glossary.waitForExistence(timeout: 10), "Glossary link missing")
        glossary.tap()
        XCTAssertTrue(app.staticTexts["Congress in one minute"].waitForExistence(timeout: 5))
        capture("18-glossary")
    }
}
