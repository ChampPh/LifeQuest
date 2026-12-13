import { SoundRadarOverlay } from './components/SoundRadarOverlay';
import { GameProvider, useGame } from './context/GameContext';
import { CharacterCreatorScreen } from './screens/CharacterCreatorScreen';
import { LinguaTownHudScreen } from './screens/LinguaTownHudScreen';
import { ProfileCreationScreen } from './screens/ProfileCreationScreen';
import { ProfileSelectionScreen } from './screens/ProfileSelectionScreen';
import { SplashScreen } from './screens/SplashScreen';
import { WelcomeMenuScreen } from './screens/WelcomeMenuScreen';

function AppContent() {
  const { screen, toastMessage } = useGame();

  return (
    <>
      {screen === 'splash' && <SplashScreen />}
      {screen === 'welcome' && <WelcomeMenuScreen />}
      {screen === 'profiles' && <ProfileSelectionScreen />}
      {screen === 'create-profile' && <ProfileCreationScreen />}
      {screen === 'character-creator' && <CharacterCreatorScreen />}
      {screen === 'game-hud' && <LinguaTownHudScreen />}

      <SoundRadarOverlay />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-full bg-dark-navy text-surface shadow-lg inline-flex items-center gap-2 border border-outline-variant/20"
        >
          <span className="material-symbols-outlined text-title-lg text-secondary-mint" aria-hidden="true">
            check_circle
          </span>
          <span className="font-headline text-label-lg">{toastMessage}</span>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <GameProvider>
      <AppContent />
    </GameProvider>
  );
}
