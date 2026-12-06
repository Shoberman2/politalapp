import SwiftUI

struct Skeleton<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        content.redacted(reason: .placeholder).allowsHitTesting(false)
            .accessibilityElement(children: .ignore).accessibilityLabel("Loading")
    }
}

struct AILine: View {
    let text: String

    init(source: String) {
        self.init(text: "Written by AI from \(source).")
    }

    init(text: String) {
        self.text = text
    }

    @Environment(\.theme) private var theme
    var body: some View {
        Text(text)
            .plainType(.fine).foregroundStyle(theme.ink3)
    }
}
