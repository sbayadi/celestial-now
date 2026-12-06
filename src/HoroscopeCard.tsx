import { horoscopes, isZodiacSign, type ZodiacSign } from './data/horoscopes'

export function HoroscopeCard({ sign, onSignChange }: {
  sign: ZodiacSign | ''
  onSignChange: (sign: ZodiacSign | '') => void
}) {
  return (
    <section className="horoscope-card" aria-labelledby="horoscope-title">
      <div className="horoscope-heading">
        <svg className="horoscope-record" viewBox="2 2 116 116" aria-hidden="true" focusable="false">
          <circle className="record-surface" cx="60" cy="60" r="56" />
          {[24, 28, 32, 36, 40, 44, 48, 52].map((radius) => (
            <circle className="record-groove" key={radius} cx="60" cy="60" r={radius} />
          ))}
          <circle cx="60" cy="60" r="19" />
          <path d="M 60 41 V 79 M 41 60 H 79 M 47 70 L 73 50 M 60 60 L 68 74" />
          <circle className="record-spindle" cx="60" cy="60" r="2.5" />
          <path d="M 25 31 A 46 46 0 0 1 57 14 M 97 78 A 42 42 0 0 1 78 98" />
          {Array.from({ length: 12 }, (_, index) => (
            <line key={index} x1="60" y1="7" x2="60" y2={index % 3 === 0 ? 13 : 10}
              transform={`rotate(${index * 30} 60 60)`} />
          ))}
        </svg>
        <div>
          <h2 id="horoscope-title">Daily Horoscope</h2>
          <p className="horoscope-note">Symbolic astrology for reflection, separate from the Atlas’s scientific sky calculations.</p>
        </div>
      </div>
      <label className="control">
        <span className="control-label">Zodiac sign</span>
        <select className="control-select" value={sign} onChange={(event) => {
          const value = event.currentTarget.value
          onSignChange(isZodiacSign(value) ? value : '')
        }}>
          <option value="">Choose your sign</option>
          {Object.keys(horoscopes).map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <div className="horoscope-reflection" aria-live="polite" aria-atomic="true">
        {sign ? (
          <>
            <h3>{sign}</h3>
            <p>{horoscopes[sign]}</p>
          </>
        ) : <p>Choose a sign to read your reflection.</p>}
      </div>
    </section>
  )
}
