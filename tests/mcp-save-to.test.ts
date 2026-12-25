// @vitest-environment node
import {
    chmod,
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    realpath,
    rm,
    symlink,
    writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { CreationFiles } from '../apps/desktop/src/main/mcp/files'
import { resolveSaveTo, writeNew } from '../apps/desktop/src/main/mcp/save-to'

/** A home folder with a project in it, and a folder next to it that is out of bounds. */
let root = ''
let home = ''
let site = ''
const outside = () => join(root, 'outside')

const made = { fileName: 'umber-a-vase.png', bytes: new Uint8Array([1, 2, 3]) }

async function save(path: string, file = made) {
    return await writeNew(await resolveSaveTo(path, 'image'), file)
}

beforeEach(async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), 'umber-save-test-')))
    home = join(root, 'home')
    site = join(home, 'site', 'public')
    await mkdir(site, { recursive: true })
    await mkdir(outside())
    vi.stubEnv('HOME', home)
    vi.stubEnv('USERPROFILE', home)
})

afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(root, { recursive: true })
})

test('a folder keeps the name Umber gave, a file path gives its own', async () => {
    expect(await save(site)).toBe(join(site, 'umber-a-vase.png'))
    expect(await save(join(site, 'hero.png'))).toBe(join(site, 'hero.png'))
    expect([...(await readFile(join(site, 'hero.png')))]).toEqual([1, 2, 3])
})

test('nothing is ever overwritten, and the ending fits what was made', async () => {
    await writeFile(join(site, 'hero.webp'), 'mine')
    const webp = { ...made, fileName: 'umber-a-vase.webp' }
    expect(await save(join(site, 'hero.png'), webp)).toBe(join(site, 'hero-2.webp'))
    expect(await save(join(site, 'hero.JPG'), webp)).toBe(join(site, 'hero-3.webp'))
    expect(await readFile(join(site, 'hero.webp'), 'utf8')).toBe('mine')
})

test('a link with the name of the file is not written through', async () => {
    await symlink(join(outside(), 'stolen.png'), join(site, 'hero.png'))
    expect(await save(join(site, 'hero.png'))).toBe(join(site, 'hero-2.png'))
    expect(await readdir(outside())).toEqual([])
})

test.each([
    ['a missing folder', '/new/hero.png', 'does not exist'],
    ['another kind of file', '/site/public/hero.js', 'ends in .png'],
    ['no ending', '/site/public/hero', 'ends in .png'],
    ['a video name for an image', '/site/public/hero.mp4', 'ends in .png'],
    ['a hidden file', '/site/public/.hero.png', 'not a file name'],
    ['a control character', '/site/public/he\nro.png', 'not a file name'],
    ['the way out of home', '/site/public/../../../outside', 'outside it'],
    ['a folder next to home', '/../outside/hero.png', 'outside it'],
])('refuses %s', async (_, path, reason) => {
    await expect(resolveSaveTo(home + path, 'image')).rejects.toThrow(reason)
})

test('a path from who knows which folder is refused', async () => {
    await expect(resolveSaveTo('public/hero.png', 'image')).rejects.toThrow('absolute path')
})

test('hidden and system folders are refused at any depth, whatever their case', async () => {
    const folders = ['.ssh', 'site/.git/hooks', 'Library/Fonts', 'library/LaunchAgents', 'AppData']
    await Promise.all(folders.map((folder) => mkdir(join(home, folder), { recursive: true })))
    const refusals = await Promise.all(
        folders.map((folder) => resolveSaveTo(join(home, folder, 'a.png'), 'image').catch(String)),
    )
    expect(refusals).toEqual([
        expect.stringContaining('hidden folders'),
        expect.stringContaining('hidden folders'),
        expect.stringContaining('system folders'),
        expect.stringContaining('system folders'),
        expect.stringContaining('system folders'),
    ])
    // Only the one in the home folder belongs to the system.
    await mkdir(join(home, 'site', 'library'))
    await expect(resolveSaveTo(join(home, 'site', 'library'), 'image')).resolves.toBeDefined()
})

test('a folder that is a link counts as the folder it leads to', async () => {
    await mkdir(join(home, '.ssh'))
    await symlink(outside(), join(site, 'out'))
    await symlink(join(home, '.ssh'), join(site, 'keys'))
    await symlink(site, join(home, 'shortcut'))
    await expect(resolveSaveTo(join(site, 'out'), 'image')).rejects.toThrow('outside it')
    await expect(resolveSaveTo(join(site, 'keys', 'a.png'), 'image')).rejects.toThrow('hidden')
    expect(await save(join(home, 'shortcut', 'a.png'))).toBe(join(site, 'a.png'))
})

test('a folder Umber may not write in is refused before anything is made', async () => {
    await chmod(site, 0o500)
    await expect(resolveSaveTo(site, 'image')).rejects.toThrow('may not write')
    await chmod(site, 0o700)
})

test('a paid result is kept when its folder went away while it was being made', async () => {
    const files = new CreationFiles(join(root, 'agent-files'))
    const file = { ...made, id: 'saved', mediaType: 'image/png' }
    vi.spyOn(console, 'warn').mockImplementationOnce(() => {})
    expect(await files.deliver(file, { saveTo: join(home, 'gone'), kind: 'image' })).toMatchObject({
        path: join(root, 'agent-files', 'umber-a-vase.png'),
        note: expect.stringContaining('could not write to saveTo'),
    })
})
