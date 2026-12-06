import SwiftUI

struct Skeleton<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        content.redacted(reason: .placeholder).allowsHitTesting(false)
            .accessibilityElement(children: .ignore).accessibilityLabel("Loading")
    }
}

struct AILine: View {
    let source: String
    @Environment(\.theme) private var theme
    var body: some View {
        Text("Written by AI from \(source). Nothing is guessed from the title.")
            .plainType(.fine).foregroundStyle(theme.ink3)
    }
}
