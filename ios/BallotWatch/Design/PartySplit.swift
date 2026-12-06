import SwiftUI

struct PartySplit: View {
    struct Count: Identifiable {
        let party: Party
        let yes: Int
        let no: Int
        var id: Party { party }
        var name: String {
            switch party {
            case .democrat: "Democrats"
            case .republican: "Republicans"
            case .independent: yes + no == 1 ? "Independent" : "Independents"
            case .unknown: "Unknown party"
            }
        }
    }

    let counts: [Count]
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            ForEach(counts) { count in
                VStack(alignment: .leading, spacing: 8) {
                    AdaptivePair {
                        Text(count.name).font(Typo.inter(16, 600, relativeTo: .callout))
                            .foregroundStyle(theme.party(count.party))
                    } trailing: {
                        let digits = Typo.figureMono(16, relativeTo: .callout)
                        Text("\(Text(String(count.yes)).font(digits)) yes · \(Text(String(count.no)).font(digits)) no")
                            .font(Typo.secondary).foregroundStyle(theme.ink2)
                    }
                    VoteFill(yes: count.yes, no: count.no, solid: theme.party(count.party), pale: pale(count.party))
                        .frame(height: 10)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(count.name), \(count.yes) yes, \(count.no) no")
            }
            if !counts.isEmpty {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 16) { key }
                    VStack(alignment: .leading, spacing: 4) { key }
                }
                .font(Typo.fine).foregroundStyle(theme.ink3)
            }
        }
    }

    @ViewBuilder private var key: some View {
        keyItem("Solid is yes", theme.ink)
        keyItem("Pale is no", theme.noFill)
    }

    private func keyItem(_ title: String, _ color: Color) -> some View {
        HStack(spacing: 6) {
            Capsule().fill(color).frame(width: 18, height: 8)
            Text(title).fixedSize(horizontal: true, vertical: false)
        }
    }

    private func pale(_ party: Party) -> Color {
        switch party {
        case .democrat: theme.demSoft
        case .republican: theme.repSoft
        default: theme.indSoft
        }
    }
}
