import '../styles/BillReader.css'

// Section 2(a), page 1 of the enrolled H.R. 82. Both graphics use the
// same document excerpt. The small version stacks the note for readability.
export default function BillReader() {
  return (
    <a className="bill-figure" href="https://www.govinfo.gov/content/pkg/BILLS-118hr82enr/pdf/BILLS-118hr82enr.pdf">
      <picture>
        <source media="(max-width: 600px)" srcSet="/hr82-mobile.png" />
        <img src="/hr82.png" width="640" height="282" loading="lazy"
          alt="Read H.R. 82. Section 2 says “striking paragraph (5)”. It ended a rule that reduced Social Security payments to spouses and surviving spouses who received certain public pensions." />
      </picture>
    </a>
  )
}
