import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { ChSONDocument, Section } from '@chson/schema'

import { Cheatsheet } from './cheatsheet'

describe('Cheatsheet', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders section title and entries', () => {
    const data: ChSONDocument = {
      title: 'Git',
      publicationDate: '2026-01-01' as ChSONDocument['publicationDate'],
      description: 'Core git commands',
      retrievalDirection: 'mechanism-to-meaning',
      formatHints: { content: 'markdown' },
      sections: [
        {
          title: 'Basics',
          entries: [
            {
              anchor: 'git status',
              content: 'Show **status** and `changes`',
              url: 'https://example.com',
              details: 'Details',
            },
          ],
        },
      ],
    }

    render(<Cheatsheet data={data} />)
    expect(screen.getByText('Basics')).toBeInTheDocument()
    expect(screen.getByText('git status')).toBeInTheDocument()
    expect(screen.getByText('status')).toBeInTheDocument()
    expect(screen.getByText('changes')).toBeInTheDocument()
    expect(screen.queryByText('Details')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'More about git status' }))
    expect(screen.getByText('Details')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Link' })).toHaveAttribute('href')
    expect(screen.getByRole('link', { name: 'Link' }).getAttribute('href')).toMatch(
      /^https:\/\/example\.com\/?$/,
    )
  })

  it('shows at most one More control when both columns are non-code', () => {
    const data: ChSONDocument = {
      title: 'Git',
      publicationDate: '2026-01-01' as ChSONDocument['publicationDate'],
      description: 'Core git commands',
      formatHints: { anchor: 'markdown', content: 'markdown' },
      sections: [
        {
          title: 'Basics',
          entries: [
            {
              anchor: 'status',
              content: 'working tree',
              details: 'Extra explanation',
              url: 'https://example.com/docs',
            },
          ],
        },
      ],
    }

    render(<Cheatsheet data={data} />)

    const moreButtons = screen.getAllByRole('button', { name: /More about/i })
    expect(moreButtons).toHaveLength(1)

    fireEvent.click(moreButtons[0])
    expect(screen.getByText('Extra explanation')).toBeInTheDocument()
    expect(screen.getAllByText('Extra explanation')).toHaveLength(1)
  })

  it('omits the More control and column when there is no details or url', () => {
    const data: ChSONDocument = {
      title: 'Git',
      publicationDate: '2026-01-01' as ChSONDocument['publicationDate'],
      description: 'Core git commands',
      sections: [
        {
          title: 'Basics',
          entries: [{ anchor: 'git status', content: 'Show status' }],
        },
      ],
    }

    render(<Cheatsheet data={data} />)
    expect(screen.queryByRole('button', { name: /More/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'More' })).not.toBeInTheDocument()
  })

  it('omits the More column only for sections without secondary content', () => {
    const data: ChSONDocument = {
      title: 'Git',
      publicationDate: '2026-01-01' as ChSONDocument['publicationDate'],
      description: 'Core git commands',
      sections: [
        {
          title: 'With more',
          entries: [
            {
              anchor: 'git status',
              content: 'Show status',
              details: 'Extra',
            },
          ],
        },
        {
          title: 'Scan only',
          entries: [{ anchor: 'git log', content: 'History' }],
        },
      ],
    }

    render(<Cheatsheet data={data} />)

    // One section has a More column header; the scan-only section does not add a second.
    expect(screen.getAllByRole('columnheader', { name: 'More' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'More about git status' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /More about git log/i })).not.toBeInTheDocument()
  })

  describe('column names', () => {
    function headersBySection(data: ChSONDocument) {
      render(<Cheatsheet data={data} />)
      return screen
        .getAllByRole('table')
        .map((table) =>
          Array.from(table.querySelectorAll('th')).map((th) => th.textContent),
        )
    }

    function withLabels(
      labels: Pick<ChSONDocument, 'anchorLabel' | 'contentLabel'>,
      ...sectionLabels: Pick<Section, 'anchorLabel' | 'contentLabel'>[]
    ): ChSONDocument {
      const sections: Section[] = sectionLabels.map((section, i) => ({
        title: `Section ${i}`,
        ...section,
        entries: [{ anchor: 'git status', content: 'Show status' }],
      }))
      return {
        title: 'Git',
        publicationDate: '2026-01-01' as ChSONDocument['publicationDate'],
        description: 'Core git commands',
        ...labels,
        sections: sections as ChSONDocument['sections'],
      }
    }

    const named = { anchorLabel: 'Command', contentLabel: 'Description' }

    it('uses the document names in every section without an override', () => {
      expect(headersBySection(withLabels(named, {}, {}))).toEqual([
        ['Command', 'Description'],
        ['Command', 'Description'],
      ])
    })

    it('uses both section names only in the section that overrides them', () => {
      expect(
        headersBySection(withLabels(named, { anchorLabel: 'Key', contentLabel: 'Action' }, {})),
      ).toEqual([
        ['Key', 'Action'],
        ['Command', 'Description'],
      ])
    })

    it('falls back on each name on its own when a section overrides only one', () => {
      expect(
        headersBySection(withLabels(named, { anchorLabel: 'Key' }, { contentLabel: 'Action' })),
      ).toEqual([
        ['Key', 'Description'],
        ['Command', 'Action'],
      ])
    })

    it('falls back on the defaults when the document has no names', () => {
      expect(
        headersBySection(withLabels({}, {}, { anchorLabel: 'Key' }, { contentLabel: 'Action' })),
      ).toEqual([
        ['Anchor', 'Content'],
        ['Key', 'Content'],
        ['Anchor', 'Action'],
      ])
    })
  })

  it('does not show a More column for unsafe url alone', () => {
    const data: ChSONDocument = {
      title: 'Git',
      publicationDate: '2026-01-01' as ChSONDocument['publicationDate'],
      description: 'Core git commands',
      sections: [
        {
          title: 'Basics',
          entries: [
            {
              anchor: 'git status',
              content: 'Show status',
              url: 'javascript:alert(1)',
            },
          ],
        },
      ],
    }

    render(<Cheatsheet data={data} />)
    expect(screen.queryByRole('columnheader', { name: 'More' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /More/i })).not.toBeInTheDocument()
  })

  describe('intro', () => {
    const withIntro = (intro?: string): ChSONDocument => ({
      title: 'Git',
      publicationDate: '2026-01-01' as ChSONDocument['publicationDate'],
      description: 'Core git commands',
      ...(intro === undefined ? {} : { intro }),
      sections: [{ title: 'Basics', entries: [{ anchor: 'git status', content: 'Show status' }] }],
    })

    it('renders inline Markdown above the section cards', () => {
      const { container } = render(
        <Cheatsheet data={withIntro('Read the `git` *manual* for **more**.')} />,
      )
      const intro = container.querySelector('p')
      expect(intro).toHaveTextContent('Read the git manual for more.')
      expect(intro?.querySelector('code')).toHaveTextContent('git')
      expect(intro?.querySelector('em')).toHaveTextContent('manual')
      // Streamdown renders strong as a semibold span.
      expect(intro?.querySelector('[data-streamdown="strong"]')).toHaveTextContent('more')
      const firstCard = screen.getByText('Basics')
      expect(intro!.compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('renders nested marks inside a link', () => {
      render(<Cheatsheet data={withIntro('See [**the** `git` *docs*](https://git-scm.com/docs).')} />)
      const link = screen.getByRole('link', { name: 'the git docs' })
      expect(link).toHaveAttribute('href', 'https://git-scm.com/docs')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      expect(link.querySelector('[data-streamdown="strong"]')).toHaveTextContent('the')
      expect(link.querySelector('code')).toHaveTextContent('git')
      expect(link.querySelector('em')).toHaveTextContent('docs')
    })

    it('sends links through safeExternalUrl', () => {
      render(<Cheatsheet data={withIntro('Bad [script](javascript:alert(1)) and [relative](./x).')} />)
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      expect(screen.getByText(/Bad/)).toHaveTextContent(/^Bad script.* and relative\.$/)
    })

    it('renders nothing extra without an intro', () => {
      const { container: without } = render(<Cheatsheet data={withIntro()} />)
      const html = without.innerHTML
      cleanup()
      const { container: empty } = render(<Cheatsheet data={withIntro('')} />)
      expect(empty.innerHTML).toBe(html)
      // The first child of the renderer is the first section card, with no intro wrapper before it.
      expect(empty.firstElementChild?.firstElementChild).toHaveTextContent(/^Basics/)
      expect(empty.querySelector('[data-streamdown]')).toBeNull()
      cleanup()
      const { container: blank } = render(<Cheatsheet data={withIntro('  \n ')} />)
      expect(blank.innerHTML).toBe(html)
    })
  })
})
