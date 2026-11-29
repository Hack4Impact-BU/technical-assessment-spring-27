import { greenBranches, type GreenBranch } from '../data/transitLines'

type GreenBranchFilterProps = {
  onToggle: (branch: GreenBranch) => void
  selectedBranches: GreenBranch[]
}

export function GreenBranchFilter({
  onToggle,
  selectedBranches,
}: GreenBranchFilterProps) {
  return (
    <fieldset className="mt-4 rounded-2xl bg-coconut/35 px-4 py-3">
      <legend className="section-eyebrow px-1">Green Line branches</legend>
      <div className="flex flex-wrap gap-2">
        {greenBranches.map((branch) => {
          const isSelected = selectedBranches.includes(branch)

          return (
            <label
              key={branch}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-line-green ${
                isSelected
                  ? 'border-line-green bg-line-green text-white'
                  : 'border-ink/15 bg-paper text-ink/65 hover:border-line-green/50'
              }`}
            >
              <input
                checked={isSelected}
                className="sr-only"
                onChange={() => onToggle(branch)}
                type="checkbox"
                value={branch}
              />
              Branch {branch}
            </label>
          )
        })}
      </div>
      <p aria-live="polite" className="mt-2 text-xs text-ink/55">
        {selectedBranches.length === 0
          ? 'No branches selected'
          : `Showing branches ${selectedBranches.join(', ')}`}
      </p>
    </fieldset>
  )
}
