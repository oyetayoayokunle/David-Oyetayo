import React, { useState, useEffect, useRef } from 'react';
import { GameMode, Player, GamePhase, Challenge, ChallengeType } from './types';
import { generateChallenge, generateAIResponse, generateAIVideo } from './services/geminiService';
import { GameCard } from './components/GameCard';
import { FireIcon, EyeIcon, UsersIcon, RobotIcon, ArrowRightIcon, XIcon, CheckIcon, DiceIcon, PhoneIcon, LockIcon, CameraIcon, SendIcon, WhatsAppIcon } from './components/Icons';

const INITIAL_PLAYERS: Player[] = [
  { id: '1', name: 'Me', phoneNumber: '', score: 0 },
  { id: '2', name: 'Player 2', phoneNumber: '', score: 0 }
];

const MAX_CONSECUTIVE_TRUTHS = 2;

interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  type: 'SYSTEM' | 'CHALLENGE_REQUEST' | 'CHALLENGE_CARD' | 'ANSWER';
  timestamp: Date;
  metadata?: {
    challenge?: Challenge;
    success?: boolean;
    answerText?: string;
  };
}

function App() {
  const [mode, setMode] = useState<GameMode>('PARTY');
  const [players, setPlayers] = useState<Player[]>(INITIAL_PLAYERS);
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0);
  const [phase, setPhase] = useState<GamePhase>('SETUP');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [consecutiveTruths, setConsecutiveTruths] = useState(0);
  
  // AI Solo Mode Inputs
  const [aiInput, setAiInput] = useState('');
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [videoProgress, setVideoProgress] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeUploadId, setActiveUploadId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const currentPlayer = players[currentPlayerIdx];
  const isMe = currentPlayer.id === '1' || currentPlayer.id === 'user';
  
  // Auto scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, phase, videoProgress]);

  const startGame = (selectedMode: GameMode) => {
    setMode(selectedMode);
    if (selectedMode === 'SOLO') {
      setPlayers([
        { id: 'user', name: 'Me', score: 0, avatar: players[0].avatar },
        { id: 'ai', name: 'DareMind AI', score: 0, isAI: true, avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=DareMind' }
      ]);
    } else {
       if (players.length < 2) {
        setPlayers(INITIAL_PLAYERS);
      }
    }
    setPhase('PLAYER_SELECTION');
    setCurrentPlayerIdx(0);
    setHistory([]);
    setChatMessages([{
      id: 'init',
      senderId: 'system',
      text: '🔒 Messages and calls are end-to-end encrypted. No one outside of this chat, not even DareMind, can read or listen to them.',
      type: 'SYSTEM',
      timestamp: new Date()
    }]);
    setConsecutiveTruths(0);
  };

  const handlePlayerAdd = () => {
    const newId = (players.length + 1).toString();
    setPlayers([...players, { id: newId, name: `Friend ${newId}`, phoneNumber: '', score: 0 }]);
  };

  const handlePlayerRemove = (id: string) => {
    if (players.length > 2) {
      setPlayers(players.filter(p => p.id !== id));
    }
  };

  const handlePlayerUpdate = (id: string, field: 'name' | 'phoneNumber', value: string) => {
    setPlayers(players.map(p => p.id === id ? { ...p, [field]: value } : p));
  };

  const handleAvatarClick = (playerId: string) => {
    setActiveUploadId(playerId);
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && activeUploadId) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPlayers(players.map(p => p.id === activeUploadId ? { ...p, avatar: reader.result as string } : p));
        setActiveUploadId(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const addMessage = (msg: ChatMessage) => {
    setChatMessages(prev => [...prev, msg]);
  };

  const handleManualChoice = async (type: ChallengeType) => {
     if (type === 'TRUTH' && consecutiveTruths >= MAX_CONSECUTIVE_TRUTHS) return;

     if (type === 'TRUTH') {
       setConsecutiveTruths(prev => prev + 1);
     } else {
       setConsecutiveTruths(0);
     }

     // Add user selection message
     addMessage({
       id: Date.now().toString(),
       senderId: currentPlayer.id,
       text: type,
       type: 'CHALLENGE_REQUEST',
       timestamp: new Date()
     });

     setPhase('GENERATING');
     
     // Simulate typing delay
     setTimeout(async () => {
       const result = await generateChallenge(type, currentPlayer.name, players.map(p => p.name), history);
       
       setChallenge({
        type: type,
        text: result.text,
        intensity: result.intensity
      });
      setHistory(prev => [...prev, result.text]); 
      setPhase('CHALLENGE');
     }, 1000);
  };

  const handleComplete = (success: boolean, answer?: string) => {
    // 1. Add the Challenge Result to Chat
    if (challenge) {
      addMessage({
        id: Date.now().toString(),
        senderId: currentPlayer.id,
        text: answer || (success ? 'Completed' : 'Skipped'),
        type: 'ANSWER',
        timestamp: new Date(),
        metadata: {
          challenge: challenge,
          success: success,
          answerText: answer
        }
      });
    }

    if (success) {
      const updatedPlayers = [...players];
      updatedPlayers[currentPlayerIdx].score += 1;
      setPlayers(updatedPlayers);
    }
    
    nextTurn();
  };

  const nextTurn = () => {
    const nextIdx = (currentPlayerIdx + 1) % players.length;
    setCurrentPlayerIdx(nextIdx);
    setChallenge(null);
    setVideoProgress('');
    
    const nextPlayer = players[nextIdx];
    if (nextPlayer.isAI) {
      setPhase('AI_TURN');
      // Trigger AI turn after delay
      setTimeout(handleAiTurnStart, 1500);
    } else {
      setPhase('PLAYER_SELECTION');
    }
  };

  // AI Turn Logic
  const handleAiTurnStart = () => {
     // AI "chooses" random type
     const types: ChallengeType[] = ['TRUTH', 'DARE'];
     const chosenType = types[Math.floor(Math.random() * types.length)];
     
     addMessage({
       id: Date.now().toString(),
       senderId: 'ai',
       text: chosenType,
       type: 'CHALLENGE_REQUEST',
       timestamp: new Date()
     });

     // Now we need the USER to provide the challenge for the AI
     // We stay in AI_TURN phase but show input
  };

  const handleAiChallengeSubmit = async () => {
    if (!aiInput.trim()) return;

    // 1. User sends challenge to AI
    const type = chatMessages[chatMessages.length - 1].text as ChallengeType; // Basic assumption based on last msg

    addMessage({
      id: Date.now().toString(),
      senderId: 'user', // You are prompting the AI
      text: aiInput,
      type: 'CHALLENGE_REQUEST',
      timestamp: new Date()
    });

    setAiInput('');
    setIsAiProcessing(true);
    setVideoProgress('recording audio...'); // Fake status

    try {
      if (type === 'DARE') {
         // Generate Video
         const textPromise = generateAIResponse(aiInput, type);
         const videoPromise = generateAIVideo(aiInput);
         setVideoProgress('DareMind is recording a video...');
         
         const [text, videoUrl] = await Promise.all([textPromise, videoPromise]);
         
         addMessage({
           id: Date.now().toString(),
           senderId: 'ai',
           text: text,
           type: 'ANSWER',
           timestamp: new Date(),
           metadata: {
             success: true,
             answerText: text + (videoUrl ? ` [VIDEO_URL:${videoUrl}]` : '')
           }
         });
      } else {
        // Truth
        const response = await generateAIResponse(aiInput, type);
        addMessage({
           id: Date.now().toString(),
           senderId: 'ai',
           text: response,
           type: 'ANSWER',
           timestamp: new Date(),
           metadata: { success: true, answerText: response }
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsAiProcessing(false);
      nextTurn();
    }
  };

  const isTruthDisabled = consecutiveTruths >= MAX_CONSECUTIVE_TRUTHS;

  // Render Helpers
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const renderMessage = (msg: ChatMessage) => {
    if (msg.type === 'SYSTEM') {
      return (
        <div key={msg.id} className="flex justify-center my-4">
          <span className="bg-[#1f2c34] text-[#8696a0] text-xs px-3 py-1 rounded-lg shadow-sm text-center max-w-[80%]">
            {msg.text}
          </span>
        </div>
      );
    }

    const isMeSender = msg.senderId === '1' || msg.senderId === 'user';
    const sender = players.find(p => p.id === msg.senderId);

    // If it's an answer containing metadata about the challenge
    if (msg.type === 'ANSWER' && msg.metadata) {
       const isVideo = msg.metadata.answerText?.includes('[VIDEO_URL:');
       let videoUrl = '';
       let cleanText = msg.metadata.answerText || '';
       
       if (isVideo) {
          const match = cleanText.match(/\[VIDEO_URL:(.*?)\]/);
          if (match) {
            videoUrl = match[1];
            cleanText = cleanText.replace(match[0], '');
          }
       }

       return (
         <div key={msg.id} className={`flex flex-col mb-2 ${isMeSender ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[85%] rounded-lg p-1 shadow-sm ${isMeSender ? 'bg-[#005c4b]' : 'bg-[#202c33]'}`}>
               {/* Reply Context */}
               {msg.metadata.challenge && (
                 <div className="bg-black/20 rounded-md p-2 mb-1 border-l-4 border-purple-500">
                    <p className="text-[10px] text-purple-300 font-bold uppercase">{msg.metadata.challenge.type}</p>
                    <p className="text-xs text-white/70 line-clamp-1">{msg.metadata.challenge.text}</p>
                 </div>
               )}
               
               {/* Video Content */}
               {videoUrl && (
                  <div className="rounded-lg overflow-hidden mb-2 bg-black">
                     <video src={videoUrl} controls className="w-full max-h-64" />
                  </div>
               )}

               <div className="px-2 pb-1">
                  <p className="text-sm text-white">{cleanText}</p>
               </div>
               <div className="flex justify-end px-2 pb-1 gap-1">
                  <span className="text-[10px] text-white/60">{formatTime(msg.timestamp)}</span>
                  {isMeSender && <span className="text-[10px] text-[#53bdeb]">✓✓</span>}
               </div>
            </div>
         </div>
       );
    }

    // Standard Text Message (e.g. "TRUTH" selection)
    return (
      <div key={msg.id} className={`flex flex-col mb-2 ${isMeSender ? 'items-end' : 'items-start'}`}>
         <div className={`max-w-[70%] rounded-lg px-2 py-1 shadow-sm ${isMeSender ? 'bg-[#005c4b]' : 'bg-[#202c33]'}`}>
            <p className="text-sm text-white">{msg.text}</p>
            <div className="flex justify-end gap-1">
               <span className="text-[10px] text-white/60">{formatTime(msg.timestamp)}</span>
               {isMeSender && <span className="text-[10px] text-[#53bdeb]">✓✓</span>}
            </div>
         </div>
      </div>
    );
  };

  return (
    <div className="h-screen w-full bg-[#0b141a] overflow-hidden flex flex-col relative font-sans text-[#e9edef]">
      <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />

      {/* -------------------- HEADER -------------------- */}
      {phase !== 'SETUP' && (
        <div className="h-16 bg-[#202c33] flex items-center px-4 gap-3 shadow-md z-20 flex-shrink-0 border-b border-[#2a3942]">
          <div className="flex -space-x-2">
            {players.map(p => (
               <div key={p.id} className="w-10 h-10 rounded-full border-2 border-[#202c33] bg-slate-700 overflow-hidden relative">
                 {p.avatar ? <img src={p.avatar} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-xs font-bold">{p.name[0]}</div>}
               </div>
            ))}
          </div>
          <div className="flex-1">
            <h1 className="font-display font-black text-white text-lg leading-tight flex items-center gap-1">
              DAREMIND <span className="text-[#00a884] bg-white/10 rounded-full p-0.5"><CheckIcon className="w-3 h-3" /></span>
            </h1>
            <p className="text-xs text-[#8696a0] truncate">
              {players.map(p => p.name).join(', ')}
            </p>
          </div>
          <div className="flex gap-4 text-[#00a884]">
            <PhoneIcon className="w-5 h-5" />
            <CameraIcon className="w-5 h-5" />
          </div>
        </div>
      )}

      {/* -------------------- CHAT AREA -------------------- */}
      <div className="flex-1 overflow-y-auto bg-black relative" style={{ backgroundImage: "url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')", backgroundSize: '400px', backgroundBlendMode: 'overlay' }}>
        <div className="bg-[#0b141a]/90 min-h-full p-4 flex flex-col">
          
          {phase === 'SETUP' ? (
             <div className="m-auto w-full max-w-md bg-[#202c33] rounded-xl p-6 shadow-xl border border-[#2a3942]">
               <div className="text-center mb-6">
                 <div className="w-20 h-20 bg-[#00a884] rounded-full mx-auto flex items-center justify-center mb-4 shadow-lg animate-pulse-fast">
                   <WhatsAppIcon className="w-10 h-10 text-white" />
                 </div>
                 <h2 className="text-2xl font-display font-black text-white mb-2">DAREMIND CHAT</h2>
                 <p className="text-sm text-[#8696a0]">Add participants to start the group challenge.</p>
               </div>

               <div className="space-y-4 mb-6">
                 {players.map(p => (
                   <div key={p.id} className="flex items-center gap-3">
                      <div onClick={() => handleAvatarClick(p.id)} className="w-12 h-12 rounded-full bg-[#111b21] flex items-center justify-center cursor-pointer overflow-hidden relative group">
                        {p.avatar ? <img src={p.avatar} className="w-full h-full object-cover" /> : <CameraIcon className="w-5 h-5 text-[#8696a0]" />}
                      </div>
                      <div className="flex-1 border-b border-[#2a3942] pb-2">
                         <input 
                           value={p.name}
                           onChange={(e) => handlePlayerUpdate(p.id, 'name', e.target.value)}
                           className="w-full bg-transparent text-white font-medium focus:outline-none placeholder:text-[#8696a0]"
                           placeholder="Enter Name"
                         />
                         <input 
                           value={p.phoneNumber}
                           onChange={(e) => handlePlayerUpdate(p.id, 'phoneNumber', e.target.value)}
                           className="w-full bg-transparent text-sm text-[#8696a0] focus:outline-none placeholder:text-[#8696a0]/50"
                           placeholder="+234 Phone Number (for WhatsApp)"
                         />
                      </div>
                      {players.length > 2 && <button onClick={() => handlePlayerRemove(p.id)} className="text-red-400"><XIcon className="w-5 h-5"/></button>}
                   </div>
                 ))}
                 <button onClick={handlePlayerAdd} className="text-[#00a884] text-sm font-bold flex items-center gap-2 hover:opacity-80">+ Add Participant</button>
               </div>
               
               <div className="grid grid-cols-2 gap-3 mb-4">
                  <button onClick={() => setMode('SOLO')} className={`p-2 rounded-lg border text-sm font-bold text-center ${mode === 'SOLO' ? 'bg-[#00a884]/20 border-[#00a884] text-[#00a884]' : 'border-[#2a3942] text-[#8696a0]'}`}>Solo Mode</button>
                  <button onClick={() => setMode('PARTY')} className={`p-2 rounded-lg border text-sm font-bold text-center ${mode === 'PARTY' ? 'bg-[#00a884]/20 border-[#00a884] text-[#00a884]' : 'border-[#2a3942] text-[#8696a0]'}`}>Group Mode</button>
               </div>

               <button onClick={() => startGame(mode)} className="w-full py-3 bg-[#00a884] hover:bg-[#00c298] text-[#111b21] font-bold rounded-full transition-colors shadow-lg">
                 START MESSAGING
               </button>
             </div>
          ) : (
             <>
               {chatMessages.map(msg => renderMessage(msg))}
               
               {/* GENERATING INDICATOR */}
               {phase === 'GENERATING' && (
                  <div className="flex items-center gap-2 text-xs text-[#00a884] font-bold animate-pulse ml-2 mb-2">
                    <span>{currentPlayer.name} is typing...</span>
                  </div>
               )}

               {/* AI PROCESSING INDICATOR */}
               {isAiProcessing && (
                  <div className="flex items-center gap-2 text-xs text-[#00a884] font-bold animate-pulse ml-2 mb-2">
                    <span>DareMind AI is {videoProgress || 'recording...'}</span>
                  </div>
               )}

               {/* CHALLENGE CARD OVERLAY IN CHAT */}
               {phase === 'CHALLENGE' && challenge && (
                  <GameCard 
                    challenge={challenge}
                    player={currentPlayer.name}
                    phoneNumber={players.find(p => p.id === currentPlayer.id)?.phoneNumber}
                    playerAvatar={currentPlayer.avatar}
                    onComplete={handleComplete}
                    isSelf={isMe}
                  />
               )}

               <div ref={chatEndRef} />
             </>
          )}
        </div>
      </div>

      {/* -------------------- FOOTER / INPUT AREA -------------------- */}
      {phase !== 'SETUP' && (
        <div className="bg-[#202c33] p-2 flex items-center gap-2 shadow-lg z-20">
           {phase === 'PLAYER_SELECTION' && isMe ? (
             <div className="flex w-full gap-2">
               <button 
                  onClick={() => handleManualChoice('TRUTH')}
                  disabled={isTruthDisabled}
                  className={`flex-1 py-3 rounded-full font-bold text-sm ${isTruthDisabled ? 'bg-[#2a3942] text-gray-500' : 'bg-[#2a3942] text-[#00a884] hover:bg-[#374248]'}`}
               >
                 TRUTH {isTruthDisabled && '(MAX)'}
               </button>
               <button 
                  onClick={() => handleManualChoice('DARE')}
                  className="flex-1 py-3 rounded-full bg-[#00a884] text-[#111b21] font-bold text-sm hover:bg-[#00c298]"
               >
                 DARE
               </button>
             </div>
           ) : phase === 'AI_TURN' && isAiProcessing ? (
             <div className="w-full text-center text-[#8696a0] text-sm py-3">AI is thinking...</div>
           ) : phase === 'AI_TURN' && !isAiProcessing && !challenge ? (
             // User inputting challenge for AI
             <div className="flex w-full gap-2 items-center">
                <input 
                  value={aiInput} 
                  onChange={(e) => setAiInput(e.target.value)} 
                  className="flex-1 bg-[#2a3942] rounded-full py-3 px-4 text-white placeholder:text-[#8696a0] focus:outline-none"
                  placeholder="Type a challenge for the AI..."
                  onKeyDown={(e) => e.key === 'Enter' && handleAiChallengeSubmit()}
                />
                <button 
                  onClick={handleAiChallengeSubmit}
                  className="p-3 bg-[#00a884] rounded-full text-[#111b21]"
                >
                   <SendIcon className="w-5 h-5" />
                </button>
             </div>
           ) : (
             <div className="w-full text-center text-[#8696a0] text-sm py-3 italic">
               {phase === 'PLAYER_SELECTION' ? `Waiting for ${currentPlayer.name}...` : 'Game in progress...'}
             </div>
           )}
        </div>
      )}
    </div>
  );
}

export default App;