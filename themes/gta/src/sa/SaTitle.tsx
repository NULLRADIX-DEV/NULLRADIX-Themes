import { useGame, type Game } from '../data/GameContext.js';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Board: open missions and blocked; elsewhere open tickets and questions; only questions until loaded
function info(game: Game): string {
  if (!game.loaded) return count(game.questions, 'question', 'questions');
  if (game.active?.id === 'board') return `${count(game.open, 'mission', 'missions')}, ${game.blocked} blocked`;
  return `${game.open} open · ${count(game.questions, 'question', 'questions')}`;
}

// Page name is no heading (the core page has its h1); the help box names the board after a switch
export function SaTitle() {
  const game = useGame();
  return (
    <div className="gta-sa-title">
      <div className="gta-sa-title-text">
        <p className="gta-sa-title-page">{game.active?.label ?? ''}</p>
        <p className="gta-sa-title-info">{info(game)}</p>
      </div>
      <div className="gta-sa-help-live" role="status">
        {game.station ? (
          <p className="gta-sa-help" data-gta-part="station">
            Board: <b>{game.station}</b>
          </p>
        ) : null}
      </div>
    </div>
  );
}
