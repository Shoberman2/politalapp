import SwiftUI

enum FontFamily {
    static let display      = "Geist-SemiBold"
    static let sans         = "Geist-Regular"
    static let sansMedium   = "Geist-Medium"
    static let sansSemibold = "Geist-SemiBold"
    static let mono         = "GeistMono-Regular"
    static let monoMedium   = "GeistMono-Medium"
    static let monoSemibold = "GeistMono-SemiBold"
}

enum Typo {
    static let display = PlainType.display.font
    static let lede = PlainType.lede.font
    static let heading = PlainType.heading.font
    static let body = PlainType.body.font
    static let rowTitle = Font.custom(FontFamily.sansSemibold, size: 17, relativeTo: .body)
    static let secondary = PlainType.secondary.font
    static let meta = PlainType.meta.font
    static let fine = PlainType.fine.font
    static let figure = PlainType.figure.font

    // Existing screens adopt the new scale through their original names.
    static let displayXL = display
    static let h1 = display
    static let h2 = heading
    static let h3 = heading
    static let headline = rowTitle
    static let bodyMedium = inter(17, 500)
    static let bodySM = secondary
    static let bodySMMedium = inter(16, 500, relativeTo: .callout)
    static let caption = fine
    static let captionMedium = inter(13, 500, relativeTo: .caption)
    static let micro = fine
    static let mono = mono(14)
    static let monoSM = mono(13, relativeTo: .caption)
    static let monoMicro = monoSM
    static let monoMedium = mono(14, 500)
    static let monoData = mono(17, 600, relativeTo: .body)
    static let monoLarge = figure
    static let kicker = meta

    static func inter(_ size: CGFloat, _ weight: Int = 400, relativeTo style: Font.TextStyle = .body) -> Font {
        let face = weight < 450 ? FontFamily.sans : weight < 550 ? FontFamily.sansMedium : FontFamily.sansSemibold
        return .custom(face, size: max(13, size), relativeTo: style)
    }

    static func mono(_ size: CGFloat, _ weight: Int = 400, relativeTo style: Font.TextStyle = .footnote) -> Font {
        inter(size, weight, relativeTo: style).monospacedDigit()
    }

    /// Use on individual counts and figures. Legacy mono labels contain prose.
    static func figureMono(_ size: CGFloat, _ weight: Int = 400, relativeTo style: Font.TextStyle = .footnote) -> Font {
        let face = weight < 450 ? FontFamily.mono : weight < 550 ? FontFamily.monoMedium : FontFamily.monoSemibold
        return .custom(face, size: max(13, size), relativeTo: style)
    }
}

extension View {
    func kickerStyle(_ color: Color) -> some View {
        font(Typo.meta).foregroundStyle(color)
    }

    func webTracking(_ em: CGFloat, size: CGFloat) -> some View {
        tracking(min(0, em * size))
    }

    func tabularFigures() -> some View { monospacedDigit() }
}

// SwiftUI's Font carries the face and scaling curve. Apply the complementary
// paragraph metrics where reading text spans multiple lines.
enum PlainType {
    case display, lede, heading, body, secondary, meta, fine, figure

    fileprivate var metrics: (face: String, size: CGFloat, height: CGFloat, tracking: CGFloat, style: Font.TextStyle) {
        switch self {
        case .display: (FontFamily.display, 30, 1.08, -0.035, .largeTitle)
        case .lede: (FontFamily.sansMedium, 21, 1.38, -0.015, .title3)
        case .heading: (FontFamily.sansSemibold, 20, 1.2, -0.02, .title3)
        case .body: (FontFamily.sans, 17, 1.45, 0, .body)
        case .secondary: (FontFamily.sans, 16, 1.42, 0, .callout)
        case .meta: (FontFamily.sans, 14, 1.4, 0, .footnote)
        case .fine: (FontFamily.sans, 13, 1.45, 0, .caption)
        case .figure: (FontFamily.monoMedium, 26, 1.2, -0.03, .title)
        }
    }

    fileprivate var font: Font {
        let m = metrics
        return .custom(m.face, size: m.size, relativeTo: m.style)
    }
}

private struct PlainTypeModifier: ViewModifier {
    let token: PlainType
    @ScaledMetric var scale: CGFloat

    init(_ token: PlainType) {
        self.token = token
        _scale = ScaledMetric(wrappedValue: 1, relativeTo: token.metrics.style)
    }

    func body(content: Content) -> some View {
        let m = token.metrics
        let nativeHeight = UIFont(name: m.face, size: m.size)?.lineHeight ?? m.size
        content.font(token.font)
            .tracking(m.tracking * m.size * scale)
            .lineSpacing((m.height * m.size - nativeHeight) * scale)
    }
}

extension View {
    func plainType(_ token: PlainType) -> some View { modifier(PlainTypeModifier(token)) }
}
