import SwiftUI

struct ProfileVote: Identifiable {
    let vote: BallotWatchAPI.VoteWithBill
    let call: RollCall?
    let stats: RollCallStats?
    let fallbackTitle: String?
    var id: String { vote.id }
    var billID: String? { vote.billID ?? vote.bill?.id ?? call?.billID }
    var position: String {
        switch vote.position {
        case .yea: "Voted Yes"
        case .nay: "Voted No"
        case .present: "Voted Present"
        case .notVoting: "Did Not Vote"
        }
    }
    var title: String {
        if let billID {
            let key = BillKey(id: billID)
            return [vote.bill?.title, fallbackTitle].compactMap { $0 }.first { BillKey.isRealTitle($0, for: key) }
                ?? key?.display ?? billID
        }
        return subjectParts.first ?? call?.question ?? "Recorded vote"
    }
    /// Senate descriptions commonly put the named measure or nominee before
    /// a semicolon and the rest of the official description after it.
    private var subjectParts: [String] {
        (call?.description ?? "").split(separator: ";", maxSplits: 1)
            .map { String($0).trimmed }.filter { !$0.isEmpty }
    }

    var motionExplanation: String? {
        guard billID == nil else { return nil }
        let definition = Glossary.termForQuestion(call?.question ?? call?.description).flatMap(Glossary.entry)?.def
        let pieces = [definition, subjectParts.dropFirst().first].compactMap { $0 }.filter { !$0.isEmpty }
        return pieces.isEmpty ? nil : pieces.joined(separator: " ")
    }
    func gist(cached: [String: String]) -> String? {
        billID.flatMap { cached[$0] } ?? motionExplanation
    }
    var result: String? {
        guard let stats,
              FloorVotes.isSane(yea: stats.totalYea, nay: stats.totalNay, chamber: call?.meta?.chamber),
              let outcome = FloorVotes.deriveResult(question: call?.question, yea: stats.totalYea, nay: stats.totalNay,
                                                    chamber: call?.meta?.chamber, description: call?.description)
        else { return nil }
        return "\(outcome) \(stats.totalYea) to \(stats.totalNay)."
    }
    var outcomeSentence: String? {
        guard let result else { return nil }
        if billID != nil, call?.question?.localizedCaseInsensitiveContains("passage") == true,
           result.hasPrefix("Passed ") || result.hasPrefix("Failed ") {
            return "The bill " + result.prefix(1).lowercased() + result.dropFirst()
        }
        return result
    }

    var split: [PartySplit.Count] {
        guard let stats, FloorVotes.isSane(yea: stats.totalYea, nay: stats.totalNay, chamber: call?.meta?.chamber) else { return [] }
        return [PartySplit.Count(party: .republican, yes: stats.repYea ?? 0, no: stats.repNay ?? 0),
                .init(party: .democrat, yes: stats.demYea ?? 0, no: stats.demNay ?? 0),
                .init(party: .independent, yes: stats.indYea ?? 0, no: stats.indNay ?? 0)].filter { $0.yes + $0.no > 0 }
    }
}

@MainActor
final class VoteGists: ObservableObject {
    @Published private(set) var summaries: [String: String] = [:]
    @Published private(set) var checked = Set<String>()
    @Published private(set) var failed = Set<String>()
    @Published private(set) var sheetResults: [String: BallotWatchAPI.PlainEnglishResult] = [:]
    private let batch: ([String]) async throws -> [String: String]
    private let explain: (String) async -> BallotWatchAPI.PlainEnglishResult
    private var pending: [String: Task<[String: String], Error>] = [:]
    private var sheetRequests = Set<String>()

    init(batch: @escaping ([String]) async throws -> [String: String] = BallotWatchAPI.cachedVoteExplanations,
         explain: @escaping (String) async -> BallotWatchAPI.PlainEnglishResult = BallotWatchAPI.plainEnglishResult) {
        self.batch = batch
        self.explain = explain
    }

    func loadVisible(_ ids: [String]) async {
        let missing = Set(ids).subtracting(checked).subtracting(pending.keys)
        guard !missing.isEmpty else { return }
        let request = Task { try await batch(missing.sorted()) }
        for id in missing { pending[id] = request }
        do {
            let cached = try await request.value
            summaries.merge(cached) { existing, _ in existing }
            checked.formUnion(missing)
            failed.subtract(missing)
        } catch {
            failed.formUnion(missing)
        }
        for id in missing { pending[id] = nil }
    }

    /// Only a tap can enter this path. Reopening a sheet shares its first
    /// request, including when the reader dismisses it before the reply.
    func opened(billID: String?) async {
        guard let id = billID, summaries[id] == nil else { return }
        if let request = pending[id], let cached = try? await request.value, cached[id] != nil { return }
        guard summaries[id] == nil, sheetRequests.insert(id).inserted else { return }
        let request = Task { await explain(id) }
        let result = await request.value
        sheetResults[id] = result
        if case .ready(let plain) = result {
            summaries[id] = plain.summary
            checked.insert(id)
        }
    }
}

struct VoteSheet: View {
    @ObservedObject var gists: VoteGists
    let item: ProfileVote
    let memberName: String
    let party: Party
    let openBill: (String) -> Void
    let openRoll: (String) -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(item.position).plainType(.display)
                Text([item.title, MembersFormat.shortDate(item.vote.date)].joined(separator: " · "))
                    .plainType(.secondary).foregroundStyle(theme.ink2)
                if let text = item.gist(cached: gists.summaries) {
                    Text(text).plainType(.body)
                } else if let id = item.billID {
                    switch gists.sheetResults[id] {
                    case .ready(let plain): Text(plain.summary).plainType(.body)
                    case .noSource: Text("Congress has not published this bill’s text yet.").plainType(.secondary)
                    case .unavailable, .failed: Text("The bill description is unavailable.").plainType(.secondary)
                    case nil: Skeleton { Text("Reading the bill’s text.").plainType(.body) }
                    }
                }
                if !item.split.isEmpty {
                    Text("How It Split").plainType(.heading)
                    PartySplit(counts: item.split)
                }
                let majority = VotingPatterns.partyMajorityDirection(stats: item.stats, party: party)
                let line = [MembersNarration.sentence(name: memberName, position: item.vote.position, party: party, majority: majority),
                            item.outcomeSentence].compactMap { $0 }.joined(separator: " ")
                if !line.isEmpty { Text(line).plainType(.body) }
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 20) { actions }.fixedSize()
                    VStack(alignment: .leading, spacing: 4) { actions }
                }
            }.frame(maxWidth: .infinity, alignment: .leading).padding(24)
        }
        .foregroundStyle(theme.ink).presentationBackground(theme.surface)
        .presentationDetents([.medium, .large]).presentationDragIndicator(.visible)
        .task { await gists.opened(billID: item.billID) }
    }
    @ViewBuilder private var actions: some View {
        if let id = item.billID { Button("Open Bill") { openBill(id) }.buttonStyle(PrimaryButtonStyle(fullWidth: false)) }
        if let id = item.vote.rollCallID { Button("See every vote") { openRoll(id) }.buttonStyle(SecondaryButtonStyle()) }
    }
}
