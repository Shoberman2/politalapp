import SwiftUI

enum AppAppearance: String, CaseIterable {
    case light, dark
    static let key = "appAppearance"
    var scheme: ColorScheme { self == .dark ? .dark : .light }
}

struct Theme {
    var scheme: ColorScheme

    private func color(_ light: UInt32, _ dark: UInt32) -> Color {
        Color(hex: scheme == .dark ? dark : light)
    }

    var bg: Color { color(0xFAFAF7, 0x111110) }
    var surface: Color { color(0xFFFFFF, 0x1C1C1A) }
    var dim: Color { color(0xF1F0EB, 0x242422) }
    var ink: Color { color(0x1A1A18, 0xE8E6E1) }
    var ink2: Color { color(0x5A574F, 0xB4B2AC) }
    var ink3: Color { color(0x6D6B63, 0x8C8A84) }
    var accent: Color { color(0x1D4ED8, 0x5B8DEF) }
    var ok: Color { color(0x15803D, 0x34C77B) }
    var bad: Color { color(0xB4372F, 0xEF5B5B) }
    var dem: Color { color(0x2563EB, 0x60A5FA) }
    var rep: Color { color(0xDC2626, 0xF87171) }
    var ind: Color { color(0x5A574F, 0xB4B2AC) }
    var demSoft: Color { color(0xDCE6FB, 0x2F4259) }
    var repSoft: Color { color(0xFADEDC, 0x5A3432) }
    var indSoft: Color { color(0xE4E3DE, 0x474644) }
    var noFill: Color { color(0xC9C7BF, 0x686761) }

    func party(_ party: Party) -> Color {
        switch party {
        case .democrat: dem
        case .republican: rep
        case .independent: ind
        case .unknown: ink3
        }
    }

    func position(_ position: VotePosition) -> Color {
        position == .yea ? ink : ink2
    }

    // Compatibility for screens migrating in Phases 1 through 4.
    var text: Color { ink }
    var textSecondary: Color { ink2 }
    var textMuted: Color { ink3 }
    var surfaceRaised: Color { surface }
    var accentHover: Color { accent }
    var border: Color { dim }
    var borderSoft: Color { dim }
    var bgTint: Color { dim }
    var fillSoft: Color { dim }
    var ruleStrong: Color { ink2 }
    var onAccent: Color { scheme == .dark ? bg : surface }
    var accentSubtle: Color { accent.opacity(0.08) }
    // Legacy screens use success and error for both results and individual votes.
    // Only StatusWord can distinguish the result, so keep these aliases neutral.
    var success: Color { ink }
    var error: Color { ink2 }
    var warning: Color { ink2 }
    var info: Color { accent }
}

/// Source compatibility for callers that explicitly request a fixed scheme.
enum Palette {
    private static let light = Theme(scheme: .light)
    private static let dark = Theme(scheme: .dark)
    static let bgLight = light.bg
    static let surfaceLight = light.surface
    static let surfaceRaisedLight = light.surfaceRaised
    static let textLight = light.ink
    static let textSecondaryLight = light.ink2
    static let textMutedLight = light.ink3
    static let accentLight = light.accent
    static let accentHoverLight = light.accentHover
    static let borderLight = light.border
    static let borderLightLight = light.borderSoft
    static let bgDark = dark.bg
    static let surfaceDark = dark.surface
    static let surfaceRaisedDark = dark.surfaceRaised
    static let textDark = dark.ink
    static let textSecondaryDark = dark.ink2
    static let textMutedDark = dark.ink3
    static let accentDark = dark.accent
    static let accentHoverDark = dark.accentHover
    static let borderDark = dark.border
    static let borderLightDark = dark.borderSoft
}

private struct ThemeKey: EnvironmentKey {
    static let defaultValue = Theme(scheme: .light)
}

extension EnvironmentValues {
    var theme: Theme {
        get { self[ThemeKey.self] }
        set { self[ThemeKey.self] = newValue }
    }
}

/// Injects a `Theme` matching the current color scheme. Applied once at the
/// root so nothing downstream has to think about it.
struct ThemedRoot: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    func body(content: Content) -> some View {
        content.environment(\.theme, Theme(scheme: scheme))
    }
}

extension View {
    func themed() -> some View { modifier(ThemedRoot()) }
}

// MARK: - Spacing

/// Four-point grid. Use lg at the screen edges and xl between sections.
enum Space {
    static let xxs: CGFloat = 4
    static let xs:  CGFloat = 8
    static let sm:  CGFloat = 12
    static let md:  CGFloat = 16
    static let lg:  CGFloat = 24
    static let xl:  CGFloat = 32
    static let xxl: CGFloat = 48
    static let xxxl: CGFloat = 64
}

// MARK: - Radius

/// Buttons carry a larger radius than everything else on purpose: roundness is
/// the signal that something is pressable (DESIGN.md § Layout).
enum Radius {
    // Web: --r-btn, --r-toggle, --r-icon, --r-sm, --r-md, --r-lg.
    static let sheet: CGFloat = 24
    static let button: CGFloat = 9999
    static let toggle: CGFloat = 12
    static let icon: CGFloat = 10
    static let sm: CGFloat = 3      // tags, chips
    static let md: CGFloat = 12      // inputs, panels
    static let lg: CGFloat = 16     // cards, hero panels
    static let full: CGFloat = 9999 // avatars
}

// MARK: - Motion

/// "The content is serious; motion should be calm." No springs, no bounce.
enum Motion {
    static let micro  = Animation.easeOut(duration: 0.08)
    static let short  = Animation.easeOut(duration: 0.15)
    static let medium = Animation.easeInOut(duration: 0.25)
    static let long   = Animation.easeInOut(duration: 0.4)
}

// MARK: - Color hex helper

extension Color {
    init(hex: UInt32) {
        self.init(
            .sRGB,
            red:   Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue:  Double(hex & 0xFF) / 255,
            opacity: 1
        )
    }
}
