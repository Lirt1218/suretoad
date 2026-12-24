import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { LevelEditorModal } from './components/LevelEditorModal';
import { LevelSelectModal } from './components/LevelSelectModal';
import { MainMenu } from './components/MainMenu';
import { PauseModal } from './components/PauseModal';
import { ResultModal } from './components/ResultModal';
import { SaveModal } from './components/SaveModal';
import { TouchControls } from './components/TouchControls';
import { VersusSelectModal } from './components/VersusSelectModal';
import { CustomLevelRecord } from './game/customLevels';
import { GameEngine } from './game/engine';
import { Language, loadLanguage, saveLanguage } from './game/i18n';
import { STAGES } from './game/levels';
import { OnlineClient, OnlineRole } from './game/onlineClient';
import { loadOrCreateActiveSave } from './game/storage';
import { HudSnapshot, SaveSlotData, StageConfig, VersusConfig } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveSlotData>(() => loadOrCreateActiveSave());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [modal, setModal] = useState<'none' | 'levels' | 'saves' | 'versus' | 'editor'>('none');
  const [editorRecord, setEditorRecord] = useState<CustomLevelRecord | null>(null);

  const handleToggleLang = () => {
    setLang((prev) => {
      const next: Language = prev === 'zh' ? 'en' : 'zh';
      saveLanguage(next);
      engineRef.current?.setLanguage(next);
      return next;
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(
      canvas,
      (snap) => setHud(snap),
      (updatedSave) => setSave(updatedSave)
    );
    engine.setLanguage(loadLanguage());
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStartContinue = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const allCleared = save.clearedStages.filter((i) => i < STAGES.length).length >= STAGES.length;
    const targetStage = allCleared ? 0 : Math.min(save.unlockedStage, STAGES.length - 1);
    eng.startStage(targetStage);
  };

  const handleSelectStage = (index: number) => {
    setModal('none');
    engineRef.current?.startStage(index);
  };

  const handleStartVersus = (cfg: VersusConfig) => {
    setModal('none');
    engineRef.current?.startVersus(cfg);
  };

  const handleStartOnline = (client: OnlineClient, role: OnlineRole, cfg: VersusConfig) => {
    setModal('none');
    engineRef.current?.startOnlineMatch(client, role, cfg);
  };

  const handleTestCustomLevel = (stage: StageConfig, record: CustomLevelRecord) => {
    setEditorRecord(record);
    setModal('none');
    engineRef.current?.startCustomStage(stage);
  };

  const handleReturnEditor = () => {
    engineRef.current?.setScreen('TITLE_MENU');
    setModal('editor');
  };



  const handleCloseModal = () => {
    setModal('none');
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0e0d18]">
      {/* Live Full-Resolution Game Canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
      />

      {/* Main Menu Overlay */}
      {hud?.screen === 'TITLE_MENU' && modal === 'none' && (
        <MainMenu
          save={save}
          muted={hud.muted}
          lang={lang}
          onToggleLang={handleToggleLang}
          onStart={handleStartContinue}
          onStartSoulTrial={() => engineRef.current?.startSoulTrial()}
          onOpenLevels={() => setModal('levels')}
          onOpenSaves={() => setModal('saves')}
          onOpenVersus={() => setModal('versus')}
          onOpenEditor={() => setModal('editor')}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.screen === 'PLAYING' && (
        <>
          <GameHUD
            hud={hud}
            lang={lang}
            onPause={() => engineRef.current?.togglePause()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onUsePotion={() => engineRef.current?.usePotion()}
            onSkill1={() => engineRef.current?.triggerSkill1()}
            onSkill2={() => engineRef.current?.triggerSkill2()}
            onDash={() => engineRef.current?.triggerDash()}
            onBoomerang={() => engineRef.current?.triggerBoomerang()}
            onBomb={() => engineRef.current?.triggerBomb()}
            onInteract={() => engineRef.current?.triggerInteract()}
            onReturnEditor={hud.isCustomTest ? handleReturnEditor : undefined}
          />
          {!hud.versus && (
            <TouchControls
              lang={lang}
              genre={hud.genre}
              nearPrompt={Boolean(hud.nearPrompt)}
              hasBoomerang={hud.hasBoomerang}
              hasBombs={hud.hasBombs}
              onMove={(d) => engineRef.current?.setTouchMove(d)}
              onJump={() => engineRef.current?.triggerJump()}
              onAttack={() => engineRef.current?.triggerAttack()}
              onDash={() => engineRef.current?.triggerDash()}
              onSkill1={() => engineRef.current?.triggerSkill1()}
              onSkill2={() => engineRef.current?.triggerSkill2()}
              onPotion={() => engineRef.current?.usePotion()}
              onBoomerang={() => engineRef.current?.triggerBoomerang()}
              onBomb={() => engineRef.current?.triggerBomb()}
              onInteract={() => engineRef.current?.triggerInteract()}
            />
          )}
        </>
      )}

      {/* Pause Modal */}
      {hud && hud.screen === 'PAUSED' && modal === 'none' && (
        <PauseModal
          stageName={hud.stageName}
          lang={lang}
          onToggleLang={handleToggleLang}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartStage()}
          onOpenSaves={() => setModal('saves')}
          onMainMenu={() => engineRef.current?.setScreen('TITLE_MENU')}
          onReturnEditor={hud.isCustomTest ? handleReturnEditor : undefined}
        />
      )}

      {/* Stage Clear / Victory / Game Over / Versus Result Modal */}
      {hud &&
        (hud.screen === 'STAGE_CLEAR' ||
          hud.screen === 'VICTORY' ||
          hud.screen === 'GAME_OVER' ||
          hud.screen === 'VERSUS_RESULT') &&
        modal === 'none' && (
          <ResultModal
            hud={hud}
            lang={lang}
            onNextStage={() => engineRef.current?.nextStage()}
            onRestart={() => engineRef.current?.restartStage()}
            onRespawnCheckpoint={() => engineRef.current?.respawnAtCheckpoint()}
            onMainMenu={() => engineRef.current?.setScreen('TITLE_MENU')}
            onRematchVersus={() => engineRef.current?.rematchVersus()}
            onChangeOpponent={() => {
              engineRef.current?.setScreen('TITLE_MENU');
              setModal('versus');
            }}
            onReturnEditor={hud.isCustomTest ? handleReturnEditor : undefined}
          />
        )}

      {/* Secondary Modals */}
      {modal === 'levels' && (
        <LevelSelectModal
          save={save}
          lang={lang}
          onSelectStage={handleSelectStage}
          onClose={handleCloseModal}
        />
      )}

      {modal === 'versus' && (
        <VersusSelectModal
          lang={lang}
          onClose={handleCloseModal}
          onStart={handleStartVersus}
          onStartOnline={handleStartOnline}
        />
      )}

      {modal === 'editor' && (
        <LevelEditorModal
          initialRecord={editorRecord}
          onClose={handleCloseModal}
          onTestPlay={handleTestCustomLevel}
        />
      )}



      {modal === 'saves' && (
        <SaveModal
          activeSlotId={save.slotId}
          lang={lang}
          onLoadSave={(data) => engineRef.current?.applySave(data)}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}
