#if DEBUG
import SwiftUI

/// Launch with --component-gallery to inspect the shared views in isolation.
struct ComponentGallery: View {
    @Environment(\.theme) private var theme
    @State private var sheet: Detail?
    private enum Detail: String, Identifiable {
        case vote = "Voted No", member = "Sanford Bishop", bill = "American Enrichment Deployment Act"
        var id: Self { self }
    }
    private let counts = [
        PartySplit.Count(party: .republican, yes: 210, no: 1),
        PartySplit.Count(party: .democrat, yes: 7, no: 206)
    ]
    private let title = "Retirement Fairness for Charities and Educational Institutions Act"

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 32) {
                VStack(alignment: .leading, spacing: 12) {
                    Text("\(Text("Passed").foregroundColor(theme.ok)) \(Text("217").font(Typo.figureMono(30, 500, relativeTo: .largeTitle))) to \(Text("207").font(Typo.figureMono(30, 500, relativeTo: .largeTitle)))")
                        .plainType(.display)
                        .accessibilityAddTraits(.isHeader)
                    Text("The PROOF Act would require states to give the Attorney General information to investigate fraud in certain federal programs.")
                        .plainType(.lede)
                    Text("House · Sep 16, 2026 · 9 absent")
                        .plainType(.meta).foregroundStyle(theme.ink3)
                }
                PartySplit(counts: counts)
                VStack(alignment: .leading, spacing: 20) {
                    DesignRows.MemberRow(bioguideID: "B000490", name: "Sanford Bishop", party: .democrat, seat: "GA-2") { sheet = .member }
                    FactRow(facts: [.init(value: "95%", label: "Votes with his party"), .init(value: "98%", label: "Votes attended"), .init(value: "701", label: "Votes this Congress")])
                }
                Button { sheet = .vote } label: {
                    VoteRow(position: "Voted No", date: "Nov 11", title: title, gist: "Changes how retirement plans invest. Passed 295 to 128.")
                }.buttonStyle(.plain)
                Button { sheet = .bill } label: {
                    DesignRows.BillRow(title: Detail.bill.rawValue, gist: "Uranium enrichment facilities could start construction before receiving a license.", status: "Passed the House", date: "Nov 9, 2026")
                }.buttonStyle(.plain)
                VoteBar(yes: 394, no: 3, result: "Passed", date: "Nov 9, 2026")
                AILine(source: "the bill’s official text")
                Skeleton { Text("Loading a bill description").font(Typo.secondary) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(24)
        }
        .clipped()
        .foregroundStyle(theme.ink).background(theme.bg)
        .sheet(item: $sheet) { detail in
            SheetScaffold(title: detail.rawValue, primaryTitle: "Done", primaryAction: { sheet = nil },
                          secondaryTitle: detail == .vote ? "View member" : "View vote",
                          secondaryAction: { sheet = detail == .vote ? .member : .vote }) {
                switch detail {
                case .vote:
                    Text(title).plainType(.body)
                    PartySplit(counts: [.init(party: .democrat, yes: 83, no: 128), .init(party: .republican, yes: 211, no: 0)])
                case .member: PartyWord(party: .democrat)
                case .bill: StatusWord("Passed the House")
                }
            }
        }
    }
}
#endif
