import SwiftUI

struct AdaptivePair<Leading: View, Trailing: View>: View {
    @ViewBuilder var leading: Leading
    @ViewBuilder var trailing: Trailing
    @Environment(\.dynamicTypeSize) private var size

    var body: some View {
        ViewThatFits(in: .horizontal) {
            if !size.isAccessibilitySize {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    leading.fixedSize()
                    Spacer(minLength: 0)
                    trailing.fixedSize()
                }
            }
            VStack(alignment: .leading, spacing: 4) {
                leading
                trailing
            }
        }
    }
}

// The original BillRow and MemberRow remain in Features until Phase 3.
enum DesignRows {
    struct MemberRow: View {
        let bioguideID: String
        let name: String
        let party: Party
        let seat: String
        let open: () -> Void
        @Environment(\.theme) private var theme
        @Environment(\.dynamicTypeSize) private var size

        var body: some View {
            Button(action: open) {
                let layout = size.isAccessibilitySize
                    ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12))
                    : AnyLayout(HStackLayout(spacing: 12))
                layout {
                    MemberPhoto(bioguideID: bioguideID, name: name, size: 48)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(name).font(Typo.rowTitle).foregroundStyle(theme.ink)
                        HStack(alignment: .firstTextBaseline, spacing: 4) {
                            PartyWord(party: party)
                            Text("· \(seat)")
                        }
                        .font(Typo.meta).foregroundStyle(theme.ink2)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
    }

    struct BillRow: View {
        let title: String
        var gist: String?
        let status: String
        let date: String
        @Environment(\.theme) private var theme

        var body: some View {
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(Typo.rowTitle).foregroundStyle(theme.ink)
                if let gist { Text(gist).plainType(.secondary).foregroundStyle(theme.ink2) }
                AdaptivePair { StatusWord(status) } trailing: { Text(date) }
                    .font(Typo.meta).foregroundStyle(theme.ink3)
            }
        }
    }
}

struct VoteRow: View {
    let position: String
    let date: String
    let title: String
    var gist: String?
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("\(Text(position).fontWeight(.semibold).foregroundColor(theme.ink)) · \(date)")
                .font(Typo.secondary).foregroundStyle(theme.ink3)
            Text(title).font(Typo.rowTitle).foregroundStyle(theme.ink)
            if let gist { Text(gist).plainType(.secondary).foregroundStyle(theme.ink2) }
        }
    }
}

struct VoteBlock: View {
    struct Line: Identifiable {
        let id: String
        let position: String
        var date: String?
        var result: String?
        let open: () -> Void

        var detail: String { [date, result].compactMap { $0 }.joined(separator: " · ") }
    }

    let title: String
    let first: Line
    var additional: [Line] = []
    var gist: String?
    var loadingGist = false
    @Environment(\.dynamicTypeSize) private var size
    @Environment(\.theme) private var theme

    var body: some View {
        Group {
            if additional.isEmpty {
                button(first) {
                    VStack(alignment: .leading, spacing: 6) { billTitle; voteLine(first); description }
                }
            } else {
                VStack(alignment: .leading, spacing: 1) {
                    // The first line supplies the equivalent VoiceOver action.
                    button(first) { billTitle }.accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach([first] + additional) { line in
                            button(line) { voteLine(line).padding(.vertical, 5) }
                        }
                    }
                    if gist != nil || loadingGist {
                        button(first) { description }.accessibilityHidden(true)
                    }
                }
            }
        }
        .multilineTextAlignment(.leading)
    }

    private var billTitle: some View {
        Text(title).font(Typo.rowTitle).foregroundStyle(theme.ink).lineLimit(4)
            .allowsTightening(size.isAccessibilitySize)
            .fixedSize(horizontal: false, vertical: true)
    }

    private func voteLine(_ line: Line) -> some View {
        let position = Text(line.position).fontWeight(.semibold).foregroundColor(theme.ink)
        let suffix = line.detail.isEmpty ? "" : " · " + line.detail
        return Text("\(position)\(suffix)").font(Typo.secondary).foregroundStyle(theme.ink2)
            .fixedSize(horizontal: false, vertical: true)
    }

    @ViewBuilder private var description: some View {
        if let gist {
            Text(gist).font(Typo.secondary).foregroundStyle(theme.ink2).lineLimit(2)
                .fixedSize(horizontal: false, vertical: true)
        } else if loadingGist {
            Skeleton { Text("Bill description").font(Typo.secondary) }
        }
    }

    private func button<Content: View>(_ line: Line, @ViewBuilder label: () -> Content) -> some View {
        Button(action: line.open) {
            label().frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel([title, line.position, line.detail].filter { !$0.isEmpty }.joined(separator: ", "))
        .accessibilityValue(line.id == first.id ? gist ?? "" : "")
        .accessibilityIdentifier("profileVote")
    }
}

struct FactRow: View {
    struct Fact: Identifiable {
        let value: String
        let label: String
        var action: (() -> Void)?
        var id: String { label }
    }
    let facts: [Fact]
    @Environment(\.dynamicTypeSize) private var size
    @Environment(\.theme) private var theme

    var body: some View {
        let layout = size.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 20))
            : AnyLayout(HStackLayout(alignment: .top, spacing: 12))
        layout {
            ForEach(facts) { fact in
                if let action = fact.action {
                    Button(action: action) { label(fact) }.buttonStyle(.plain)
                } else {
                    label(fact)
                }
            }
        }
    }

    private func label(_ fact: Fact) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(fact.value).plainType(.figure).foregroundStyle(theme.ink)
            Text(fact.label).plainType(.fine).foregroundStyle(theme.ink2)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(Rectangle()).accessibilityElement(children: .combine)
    }
}
