import { t } from '../strings';
import { navigate } from '../router';
import { Icon } from '../components/Icon';

// Full-screen game layout (spec section 11.4). Stage 3 and Stage 5 fill it in.
// The End game button stays in view at all times.
export function GameScreen() {
  return (
    <div class="game">
      <div class="game-top">
        <button class="secondary end-game" onClick={() => navigate('play', true)}>
          <Icon name="close" size={20} /> {t('endGame')}
        </button>
      </div>
      <div class="game-body">
        <p class="game-text">{t('gamePlaceholder')}</p>
      </div>
    </div>
  );
}
