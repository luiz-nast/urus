// Which window shows what: one home window and at most one window per project.
export class WindowRegistry<W> {
  home: W | null = null
  private projects = new Map<string, W>()

  // an open project is focused, never duplicated
  openProject(slug: string, create: () => W, focus: (w: W) => void): { w: W; created: boolean } {
    const have = this.projects.get(slug)
    if (have) { focus(have); return { w: have, created: false } }
    const w = create()
    this.projects.set(slug, w)
    return { w, created: true }
  }

  // `w` guards against the late 'closed' event of an old window removing its replacement
  forget(slug: string, w: W): void { if (this.projects.get(slug) === w) this.projects.delete(slug) }
  clearHome(w: W): void { if (this.home === w) this.home = null }
  projectSlugs(): string[] { return [...this.projects.keys()] }
}
