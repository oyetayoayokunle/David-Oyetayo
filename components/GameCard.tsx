import React, { useState } from 'react';
import { Challenge } from '../types';
import { EyeIcon, FireIcon, CheckIcon, WhatsAppIcon } from './Icons';

interface GameCardProps {
  challenge: Challenge;
  player: string;
  phoneNumber?: string;
  playerAvatar?: string;
  onComplete: (success: boolean, answer?: string) => void;
  isSelf: boolean;
}

export const GameCard: React.FC<GameCardProps> = ({ challenge, player, phoneNumber, playerAvatar, onComplete, isSelf }) => {
  const [answer, setAnswer] = useState('');
  const isTruth = challenge.type === 'TRUTH';
  
  // WhatsApp colors and styling
  const bgColor = 'bg-[#202c33]'; // Chat bubble dark
  const accentColor = isTruth ? 'text-purple-400' : 'text-green-400';

  const handleSubmit = (success: boolean) => {
    if (success && isTruth && !answer.trim()) {
      alert("Please type your truth!");
      return;
    }
    onComplete(success, answer);
  };

  const handleShare = () => {
    if (phoneNumber) {
      const text = `Hey ${player}! I dare you: ${challenge.text}`;
      const url = `https://wa.me/${phoneNumber.replace(/\s+/g, '')}?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank');
    }
  };

  return (
    <div className={`w-full max-w-sm mx-auto ${bgColor} rounded-lg p-4 flex flex-col gap-3 shadow-lg border-l-4 ${isTruth ? 'border-purple-500' : 'border-green-500'} animate-fade-in my-4`}>
      
      {/* Header */}
      <div className="flex justify-between items-center opacity-80 border-b border-white/5 pb-2">
        <div className="flex items-center gap-2">
           <span className={`font-bold text-xs tracking-widest ${accentColor} uppercase`}>{challenge.type}</span>
           {!isSelf && <span className="text-xs text-gray-400">• For {player}</span>}
        </div>
        <div className="flex gap-1">
          {[...Array(challenge.intensity || 1)].map((_, i) => (
            <FireIcon key={i} className="w-3 h-3 text-white/60" />
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="py-2">
           <h3 className="text-lg md:text-xl font-medium text-white leading-snug">
            {challenge.text}
          </h3>
      </div>
      
      {/* Text Input */}
      {isSelf ? (
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder={isTruth ? "Type your answer..." : "How did it go? (Optional)"}
          className="w-full bg-[#2a3942] text-white placeholder:text-gray-500 text-sm p-3 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#00a884] resize-none h-20"
        />
      ) : (
         <div className="bg-[#2a3942] rounded-lg p-3 text-sm text-gray-400 italic">
           Waiting for {player} to complete this...
         </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between pt-2 gap-2">
        {/* WhatsApp Share Button - Only if phone number exists and it's not me (or even if it is me, maybe send to friend?) */}
        {phoneNumber && !isSelf && (
          <button 
             onClick={handleShare}
             className="p-2 rounded-full bg-[#25D366]/20 text-[#25D366] hover:bg-[#25D366]/30 transition-colors"
             title="Send on WhatsApp"
          >
             <WhatsAppIcon className="w-5 h-5" />
          </button>
        )}

        <div className="flex gap-2 ml-auto">
            <button 
              onClick={() => handleSubmit(false)}
              className="px-4 py-2 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs font-bold tracking-wide transition-colors"
            >
              SKIP
            </button>
            <button 
              onClick={() => handleSubmit(true)}
              className="px-4 py-2 rounded-full bg-[#00a884] text-[#111b21] hover:bg-[#00c298] text-xs font-bold tracking-wide transition-colors flex items-center gap-1 shadow-sm"
            >
              <CheckIcon className="w-3 h-3" />
              {isTruth ? "SEND" : "DONE"}
            </button>
        </div>
      </div>
    </div>
  );
};