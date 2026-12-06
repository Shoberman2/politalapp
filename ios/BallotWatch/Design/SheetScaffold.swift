import SwiftUI

struct SheetScaffold<Content: View>: View {
    let title: String
    let primaryTitle: String
    let primaryAction: () -> Void
    let secondaryTitle: String
    let secondaryAction: () -> Void
    @ViewBuilder var content: Content
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var size

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text(title).plainType(.display).accessibilityAddTraits(.isHeader)
                content
                ViewThatFits(in: .horizontal) {
                    if !size.isAccessibilitySize {
                        HStack(spacing: 20) { actions }.fixedSize()
                    }
                    VStack(alignment: .leading, spacing: 8) { actions }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(24)
        }
        .foregroundStyle(theme.ink)
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .presentationBackground(theme.surface)
        .presentationCornerRadius(Radius.sheet)
    }

    @ViewBuilder private var actions: some View {
        Button(action: primaryAction) {
            Text(primaryTitle)
                .font(Typo.inter(16, 600, relativeTo: .callout))
                .foregroundStyle(theme.onAccent)
                .padding(.horizontal, 24)
                .padding(.vertical, 12)
                .frame(minHeight: 48)
                .background(theme.accent, in: Capsule())
        }
        .buttonStyle(.plain)
        Button(secondaryTitle, action: secondaryAction).buttonStyle(SecondaryButtonStyle())
    }
}
