import { DiskPie } from './DiskPie.js';
import { win95Mermaid } from './mermaid.js';
import { Win95Frame } from './Win95Frame.js';
import { WIN95_CORE_ICONS, WIN95_NAV_ICONS, Win95Icon } from './Win95Icons.js';
import type { ThemeDefinition } from '@nullradix/theme-sdk';

// Windows 95 scheme: desktop window, Start menu and taskbar instead of a sidebar, pixel icons
const win95Theme: ThemeDefinition = {
  id: 'win95',
  slots: {
    Shell: Win95Frame,
    NavIcon: ({ name }) => <Win95Icon name={WIN95_NAV_ICONS[name]} />,
    Icon: ({ name }) => <Win95Icon name={WIN95_CORE_ICONS[name]} />,
    Progress: ({ done, total, label }) => <DiskPie done={done} total={total} label={label} />,
  },
  mermaid: win95Mermaid,
};

export default win95Theme;
