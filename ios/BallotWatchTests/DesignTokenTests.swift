import SwiftUI
import XCTest
@testable import BallotWatch

final class DesignTokenTests: XCTestCase {
    private func channels(_ color: Color) -> [Double] {
        let c = color.resolve(in: EnvironmentValues())
        return [Double(c.red), Double(c.green), Double(c.blue)]
    }

    private func luminance(_ color: Color) -> Double {
        let linear = channels(color).map { $0 <= 0.04045 ? $0 / 12.92 : pow(($0 + 0.055) / 1.055, 2.4) }
        return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
    }

    private func contrast(_ foreground: Color, _ background: Color) -> Double {
        let a = luminance(foreground)
        let b = luminance(background)
        return (max(a, b) + 0.05) / (min(a, b) + 0.05)
    }

    func testTextContrast() {
        for scheme in [ColorScheme.light, .dark] {
            let t = Theme(scheme: scheme)
            let colors: [KeyPath<Theme, Color>] = [\.ink, \.ink2, \.ink3, \.accent, \.ok, \.bad, \.dem, \.rep, \.ind]
            for path in colors {
                for background in [t.bg, t.surface] {
                    XCTAssertGreaterThanOrEqual(contrast(t[keyPath: path], background), 4.5, "\(path) in \(scheme)")
                }
            }
            XCTAssertGreaterThanOrEqual(contrast(t.onAccent, t.accent), 4.5)
        }
    }

    func testIndependentUsesWarmGrey() {
        for scheme in [ColorScheme.light, .dark] {
            let t = Theme(scheme: scheme)
            XCTAssertEqual(channels(t.party(.independent)), channels(t.ink2))
            let rgb = channels(t.ind)
            XCTAssertLessThanOrEqual(rgb[2], rgb[1])
            XCTAssertLessThan(rgb.max()! - rgb.min()!, 0.05)
        }
    }

    func testLegacyLabelsUseSansAndFiguresUseGeistMono() {
        for (weight, suffix) in [(400, "Regular"), (500, "Medium"), (600, "SemiBold")] {
            let sans = Font.custom("Geist-" + suffix, size: 16, relativeTo: .callout)
            let mono = Font.custom("GeistMono-" + suffix, size: 16, relativeTo: .callout)
            XCTAssertEqual(Typo.mono(16, weight, relativeTo: .callout), sans.monospacedDigit())
            XCTAssertEqual(Typo.figureMono(16, weight, relativeTo: .callout), mono)
        }
        XCTAssertEqual(Typo.figure, Typo.figureMono(26, 500, relativeTo: .title))
    }

    func testBundledFacesResolveByPostScriptName() {
        for face in [FontFamily.sans, FontFamily.sansMedium, FontFamily.sansSemibold, FontFamily.mono, FontFamily.monoMedium, FontFamily.monoSemibold] {
            XCTAssertEqual(UIFont(name: face, size: 17)?.fontName, face)
        }
    }
}
