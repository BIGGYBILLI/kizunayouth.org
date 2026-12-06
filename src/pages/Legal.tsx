import { CONTACT_EMAIL, type LegalPage } from '../lib/legal'
import { CONTAINER, PageCta, PageMark } from '../components/Page'
import { cx } from '../lib/cx'

/** A single legal page: privacy or cookies. The copy lives in `lib/legal.ts`. */
export function Legal({ page }: { page: LegalPage }) {
  return (
    <>
      <section className="border-b border-line bg-surface pt-28 pb-16 md:pt-32 md:pb-20">
        <div className={CONTAINER}>
          <PageMark number="—" jp="約束" label={page.eyebrow} />

          <div className="mt-8 grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:gap-16">
            <h1 className="serif text-[clamp(2.3rem,5.4vw,4.2rem)] leading-[1.02]">
              {page.titleBefore}
              <br />
              <span className="text-moss italic">{page.titleAccent}</span>
            </h1>
            <p className="max-w-[34rem] text-[0.98rem] leading-[1.8] text-ink-soft">{page.lead}</p>
          </div>

          <p className="caps mt-10 text-[0.6rem] text-muted">Last updated · {page.updated}</p>
        </div>
      </section>

      <section className="bg-surface py-16 md:py-20">
        <div className={cx(CONTAINER, 'grid gap-12 lg:grid-cols-[240px_1fr] lg:gap-20')}>
          <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
            <p className="caps text-[0.58rem] text-muted">On this page</p>
            <ol className="mt-4 space-y-2.5">
              {page.sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex gap-3 text-[0.85rem] leading-snug text-muted transition-colors hover:text-moss"
                  >
                    <span className="tabular-nums opacity-60">{String(index + 1).padStart(2, '0')}</span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="max-w-[46rem]">
            {page.sections.map((section, index) => (
              <article
                key={section.id}
                id={section.id}
                className="scroll-mt-28 border-t border-line py-9 first:border-t-0 first:pt-0"
              >
                <div className="flex items-baseline gap-3">
                  <span className="caps tabular-nums text-muted">{String(index + 1).padStart(2, '0')}</span>
                  <span aria-hidden className="jp text-base text-moss">
                    {section.jp}
                  </span>
                </div>
                <h2 className="serif mt-2 text-[clamp(1.5rem,2.6vw,2rem)] leading-snug">{section.title}</h2>

                <div className="mt-4 space-y-4 text-[0.96rem] leading-[1.8] text-ink-soft">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph.slice(0, 32)}>{paragraph}</p>
                  ))}

                  {section.bullets && (
                    <ul className="space-y-2.5">
                      {section.bullets.map((bullet) => (
                        <li key={bullet.slice(0, 32)} className="flex gap-3">
                          <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-vermilion" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.note && (
                    <p className="rounded-[var(--radius-frame)] border border-line bg-surface-raised px-5 py-4 text-[0.9rem] leading-relaxed text-muted">
                      {section.note}
                    </p>
                  )}
                </div>
              </article>
            ))}

            <p className="mt-6 border-t border-line pt-8 text-[0.92rem] leading-relaxed text-muted">
              Questions about this page, or a request about your own information? Write to{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-moss underline underline-offset-4">
                {CONTACT_EMAIL}
              </a>{' '}
              and a member of the team will answer.
            </p>
          </div>
        </div>
      </section>

      <PageCta
        eyebrow="Anything unclear?"
        title="Ask us before you"
        accent="share anything."
        body="Privacy wording should not be a puzzle. If you want to know what we hold, or you want it deleted, send one email and we will sort it out with you."
      />
    </>
  )
}
