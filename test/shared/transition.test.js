import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
vi.mock("../../api/_lib/supabase.js", () => ({ supabaseAdmin: {} }))
import { isGatedPath } from '../../shared/access'
import { groups, directory, senators, representatives } from '../../src/data/transition'
import { staticContent } from '../../api/_lib/staticContent'

it('keeps the election snapshot public and gates every unique new profile', () => {
  const people = [...senators, ...representatives]
  expect(isGatedPath(directory)).toBe(false)
  expect(senators).toHaveLength(19)
  expect(people).toHaveLength(134)
  expect(new Set(people.map(p => p.slug)).size).toBe(people.length)
  const { html, markdown } = staticContent(directory)
  for (const person of people) {
    expect(person.slug).toMatch(/^[a-z0-9-]+$/)
    expect(isGatedPath(person.path)).toBe(true)
    expect(html).toContain(person.name.replaceAll("'", '&#39;'))
    expect(markdown.join(' ')).toContain(person.name)
  }
  expect(groups[3].rows.find(m => m.name === 'Julia Letlow').status).toBe('Moving to the Senate')
  expect(representatives.some(m => ['LA5', 'LA6'].includes(m.code))).toBe(false)
  expect(senators.find(m => m.code === 'OK').status).toBe('Already serving')
})

it('pairs each incoming and outgoing senator with a distinct credited local JPEG', () => {
  const people = [...senators, ...groups.find(g => g.title === 'Leaving the Senate').rows]
  const credits = readFileSync('public/senate-120/credits.txt', 'utf8')
  expect(new Set(people.map(p => p.portrait)).size).toBe(people.length)
  for (const { name, portrait } of people) {
    expect(credits).toContain(name + ' — ')
    expect(portrait).toBe('/senate-120/' + name.toLowerCase().replaceAll(' ', '-') + '.jpg')
    expect(readFileSync('public' + portrait).readUInt16BE(0)).toBe(0xffd8)
  }
})
