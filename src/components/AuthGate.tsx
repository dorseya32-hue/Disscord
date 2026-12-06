import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Headphones, MessageSquare, ShieldCheck, Users } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { ASSETS } from '../types/disscord';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#1E1F22] text-[#F2F3F5] flex items-center justify-center p-6">
      <div className="max-w-3xl w-full bg-[#2B2D31] border border-white/10 rounded-xl overflow-hidden grid md:grid-cols-[1.15fr_0.85fr]">
        <div className="p-8 md:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <img
                src={ASSETS.DISSCORD_EMBLEM}
                alt="Disscord"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-xl object-cover shrink-0"
              />
              <div>
                <h1 className="font-display text-2xl font-bold text-white tracking-tight">
                  Disscord
                </h1>
                <p className="text-xs text-[#949BA4]">
                  Live community rooms · Voice &amp; video hangout
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <h2 className="font-display text-xl font-semibold text-white text-balance">
                Jump into live servers, DMs, and voice calls.
              </h2>
              <p className="text-sm text-[#B5BAC1] leading-relaxed">
                Sign in with your account to customize your username and avatar, chat in real time with emoji reactions, and hang out in simulated voice &amp; video rooms.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {error && (
              <div className="p-3 rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/30 text-xs text-[#F23F43]">
                {error}
              </div>
            )}
            <button
              onClick={handleSignIn}
              disabled={loading}
              className="w-full py-3 px-5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-white font-medium text-sm transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
            </button>
          </div>
        </div>

        <div className="bg-[#313338] border-t md:border-t-0 md:border-l border-white/10 p-8 flex flex-col justify-center gap-5">
          <div className="flex items-start gap-3">
            <MessageSquare className="w-5 h-5 text-[#5865F2] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-white">Real-time Channels &amp; DMs</h3>
              <p className="text-xs text-[#949BA4] mt-0.5">
                Instant messages, editable history, and live emoji reactions.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Headphones className="w-5 h-5 text-[#23A55A] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-white">Voice &amp; Video Stages</h3>
              <p className="text-xs text-[#949BA4] mt-0.5">
                Live speaking rings, webcam preview, and synthesized call audio.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Users className="w-5 h-5 text-[#F0B232] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-white">Custom Profiles &amp; Servers</h3>
              <p className="text-xs text-[#949BA4] mt-0.5">
                Create servers, share invite codes, and style your persona.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#949BA4] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-white">Persistent Accounts</h3>
              <p className="text-xs text-[#949BA4] mt-0.5">
                Synced securely across tabs and sessions.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
