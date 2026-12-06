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
