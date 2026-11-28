// Entry of the theme: Vite builds dist/main.js (ESM) from it; the host provides React and the SDK at runtime
import { SearchButton, type ShellProps, type ThemeDefinition } from '@nullradix/theme-sdk';

// Example shell: header with search (SDK part), board switcher and usage, navigation left, current page right
function Shell({ nav, content, parts }: ShellProps) {
  return (
    <div data-testid="template-shell" className="template-shell">
      <header className="template-shell-header">
        <strong>My Theme</strong>
        <SearchButton />
        {parts.boardSwitcher}
        {parts.usage}
      </header>
      <nav aria-label="Navigation" className="template-shell-nav">
        {nav}
      </nav>
      <main className="template-shell-main">{content}</main>
    </div>
  );
}

// id as in manifest.json; only the slots listed here replace the default components
const theme: ThemeDefinition = { id: 'my-theme', slots: { Shell } };

export default theme;
