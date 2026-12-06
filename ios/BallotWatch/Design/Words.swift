import SwiftUI

struct StatusWord: View {
    let text: String
    @Environment(\.theme) private var theme

    init(_ text: String) { self.text = text }

    private var color: Color {
        switch text.lowercased() {
        case "passed": theme.ok
        case "failed": theme.bad
        default: theme.accent
        }
    }

    var body: some View {
        Text(text).fontWeight(.semibold).foregroundStyle(color)
    }
}

struct PartyWord: View {
    let party: Party
    var abbreviated = false
    @Environment(\.theme) private var theme

    var body: some View {
        Text(abbreviated && party != .unknown ? party.letter : party.label)
            .fontWeight(.semibold)
            .foregroundStyle(theme.party(party))
            .accessibilityLabel(party.label)
    }
}
