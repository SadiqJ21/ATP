import { useEffect, useState, useRef, useCallback } from 'react';
import { X, Send, MessageSquare, Users, Loader2, Search } from 'lucide-react';
import { supabaseRealtime } from '../../lib/api';
import { chatApi, type ChatRoom, type ChatMessage, type Profile } from '../../lib/api';

interface ChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  profile: Profile;
  accessToken: string;
}

export function ChatSidebar({ isOpen, onClose, profile, accessToken }: ChatSidebarProps) {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);

  const getAccessToken = useCallback(() => accessToken, [accessToken]);

  // Fetch rooms
  useEffect(() => {
    if (!isOpen || !accessToken) return;
    
    const fetchRooms = async () => {
      setLoadingRooms(true);
      try {
        const data = await chatApi.getRooms(accessToken);
        setRooms(data ?? []);
      } catch (err) {
        console.error('Failed to fetch chat rooms:', err);
      } finally {
        setLoadingRooms(false);
      }
    };
    
    fetchRooms();
  }, [isOpen, accessToken]);

  // Fetch messages when room changes
  useEffect(() => {
    if (!activeRoom || !accessToken) return;

    const fetchMessages = async () => {
      setLoading(true);
      try {
        const data = await chatApi.getMessages(activeRoom.id, accessToken);
        setMessages(data ?? []);
      } catch (err) {
        console.error('Failed to fetch messages:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();
  }, [activeRoom?.id, accessToken]);

  // Real-time subscription
  useEffect(() => {
    if (!activeRoom || !accessToken) return;

    const token = getAccessToken();
    supabaseRealtime.realtime.setAuth(token);

    const channel = supabaseRealtime.realtime
      .channel(`chat-room:${activeRoom.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `room_id=eq.${activeRoom.id}`,
        },
        (payload) => {
          const raw = payload.new as {
            id: string;
            room_id: string;
            sender_id: string;
            message: string;
            created_at: string;
          };

          const senderName = raw.sender_id === profile.id 
            ? profile.full_name 
            : 'Team Member';

          const newMsg: ChatMessage = {
            id: raw.id,
            room_id: raw.room_id,
            sender_id: raw.sender_id,
            message: raw.message,
            created_at: raw.created_at,
            profiles: { full_name: senderName },
          };

          setMessages((latest) =>
            latest.some((m) => m.id === raw.id) ? latest : [...latest, newMsg]
          );
        }
      )
      .subscribe((status, err) => {
        console.log(`[Realtime] room ${activeRoom.id}:`, status, err ?? '');
      });

    channelRef.current = channel;

    return () => {
      supabaseRealtime.realtime.removeChannel(channel);
    };
  }, [activeRoom?.id, accessToken, profile.id, profile.full_name, getAccessToken]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeRoom) return;

    const messageToSend = newMessage.trim();
    setNewMessage('');

    try {
      await chatApi.sendMessage(activeRoom.id, messageToSend, accessToken);
    } catch (err: any) {
      console.error('Failed to send message:', err);
      setNewMessage(messageToSend);
    }
  };

  if (!isOpen) return null;

  return (
    // Backdrop — matches notifications exactly
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-start justify-end"
      onClick={onClose}
    >
      {/* Panel — matches notifications exactly */}
      <div
        className="w-full max-w-sm h-full bg-white shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — matches notification header style */}
        {activeRoom ? (
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 flex-shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setActiveRoom(null)}
                className="p-1 hover:bg-gray-100 rounded transition-colors flex-shrink-0"
              >
                <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <MessageSquare className="w-4.5 h-4.5 text-[#2596be] flex-shrink-0" />
              <div className="min-w-0">
                <h2 className="text-base font-bold text-gray-900 truncate">{activeRoom.name}</h2>
                <p className="text-[10px] text-gray-500 truncate">
                  {activeRoom.type === 'public' ? 'All trainees' : 'Department chat'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-4.5 h-4.5 text-[#2596be]" />
              <h2 className="text-base font-bold text-gray-900">Chat</h2>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Content */}
        {activeRoom ? (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="w-5 h-5 text-[#2596be] animate-spin" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex items-center justify-center h-full text-gray-400 text-xs">
                  No messages yet. Start the conversation!
                </div>
              ) : (
                messages.map((msg) => {
                  const isSender = msg.sender_id === profile.id;
                  return (
                    <div key={msg.id} className={`flex ${isSender ? 'justify-end' : 'justify-start'}`}>
                      <div className="max-w-[80%]">
                        {!isSender && (
                          <p className="text-[10px] text-gray-500 mb-0.5 ml-1">
                            {msg.profiles?.full_name ?? 'Unknown'}
                          </p>
                        )}
                        <div className={`px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                          isSender
                            ? 'bg-[#2596be] text-white rounded-br-md'
                            : 'bg-gray-100 text-gray-800 rounded-bl-md'
                        }`}>
                          {msg.message}
                        </div>
                        <p className={`text-[9px] text-gray-400 mt-0.5 ${isSender ? 'text-right mr-1' : 'ml-1'}`}>
                          {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form onSubmit={handleSend} className="p-3 border-t border-gray-100 flex gap-2 flex-shrink-0">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message…"
                className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
              />
              <button
                type="submit"
                disabled={!newMessage.trim()}
                className="px-3 py-2 bg-[#2596be] text-white rounded-lg hover:bg-[#1f7a9c] disabled:opacity-50 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </>
        ) : (
          /* Room list */
          <div className="flex-1 overflow-y-auto">
            {loadingRooms ? (
              <div className="flex items-center justify-center h-32">
                <Loader2 className="w-5 h-5 text-[#2596be] animate-spin" />
              </div>
            ) : rooms.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-32 p-4">
                <MessageSquare className="w-8 h-8 text-gray-300 mb-2" />
                <p className="text-xs text-gray-500">No chat rooms available</p>
              </div>
            ) : (
              <div className="p-3 space-y-2">
                {rooms.map((room) => (
                  <button
                    key={room.id}
                    onClick={() => setActiveRoom(room)}
                    className="w-full text-left p-3 rounded-xl hover:bg-gray-50 transition-colors border border-gray-100"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        room.type === 'public' ? 'bg-blue-100' : 'bg-green-100'
                      }`}>
                        {room.type === 'public' ? (
                          <Users className="w-4 h-4 text-blue-600" />
                        ) : (
                          <MessageSquare className="w-4 h-4 text-green-600" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-gray-900 truncate">{room.name}</p>
                        <p className="text-[10px] text-gray-500">
                          {room.type === 'public' ? 'Public chat' : 'Department chat'}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}