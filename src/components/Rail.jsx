import { BoardIcon, Mark, SettingsIcon, StarIcon, TeamIcon } from './Icons.jsx';

const ITEMS = [
  { id: 'board', href: '#/', label: 'Board', Icon: BoardIcon },
  { id: 'team', href: '#/team', label: 'My team', Icon: TeamIcon },
  { id: 'sleepers', href: '#/sleepers', label: 'Sleepers', Icon: StarIcon },
  { id: 'settings', href: '#/settings', label: 'Settings', Icon: SettingsIcon },
];

export default function Rail({ view, myCount, sleeperCount }) {
  const count = id => (id === 'team' ? myCount : id === 'sleepers' ? sleeperCount : 0);
  return (
    <nav className="rail" aria-label="Diamond Ranks">
      <a className="rail-mark" href="#/" aria-label="Diamond Ranks, draft board" title="Diamond Ranks">
        <Mark />
      </a>
      <ul>
        {ITEMS.map(item => {
          const { id, href, label } = item;
          const Icon = item.Icon;
          return (
            <li key={id}>
              <a href={href} className="rail-item" aria-current={view === id ? 'page' : undefined} title={label}>
                <Icon />
                <span className="rail-label">{label}</span>
                {count(id) > 0 && <span className="rail-count num" aria-label={`${count(id)} players`}>{count(id)}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
