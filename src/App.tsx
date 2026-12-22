/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Send, Cpu, User, Sparkles, Loader2, Trash2, Github, Plus, MessageSquare, Menu, X, Image as ImageIcon, Paperclip, LogOut, Lock, Edit2, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { sendMessage, Message, MessagePart } from './services/gemini';

interface Chat {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
}

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [selectedImage, setSelectedImage] = useState<{ data: string, mimeType: string, name: string } | null>(null);
  
  const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
  const [tempTitle, setTempTitle] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize with a default chat if none exists
  useEffect(() => {
    if (isLoggedIn && userId && chats.length === 0) {
      const fetchChats = async () => {
        try {
          const response = await fetch(`/api/chats/${userId}`);
          if (response.ok) {
            const data = await response.json();
            if (data.length > 0) {
              setChats(data.map((c: any) => ({
                ...c,
                createdAt: new Date(c.createdAt),
                messages: c.messages.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }))
              })));
              setCurrentChatId(data[0].id);
            } else {
              createNewChat();
            }
          }
        } catch (error) {
          console.error("Failed to fetch chats:", error);
          createNewChat();
        }
      };
      fetchChats();
    }
  }, [isLoggedIn, userId]);

  const currentChat = chats.find((c) => c.id === currentChatId) || chats[0];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [currentChat?.messages]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      
      if (response.ok) {
        const user = await response.json();
        setUserId(user.id);
        setIsLoggedIn(true);
      } else {
        const error = await response.json();
        setLoginError(error.error || 'Authentication failed');
      }
    } catch (error) {
      setLoginError('Could not connect to server');
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUserId(null);
    setUsername('');
    setPassword('');
    setChats([]);
    setCurrentChatId(null);
  };

  const syncChatToBackend = async (chat: Chat) => {
    if (!userId) return;
    try {
      await fetch('/api/chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: chat.id,
          userId,
          title: chat.title,
          messages: chat.messages
        }),
      });
    } catch (error) {
      console.error("Failed to sync chat:", error);
    }
  };

  const createNewChat = () => {
    const newChatId = Date.now().toString();
    const newChat: Chat = {
      id: newChatId,
      title: 'New Conversation',
      messages: [],
      createdAt: new Date(),
    };
    setChats((prev) => [newChat, ...prev]);
    setCurrentChatId(newChatId);
    syncChatToBackend(newChat);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        const data = base64.split(',')[1];
        setSelectedImage({
          data,
          mimeType: file.type,
          name: file.name
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!input.trim() && !selectedImage) || isLoading) return;

    let chatId = currentChatId;
    let chatToUpdate = currentChat;

    // If no chat exists or currentChatId is null, create a new chat first
    if (!chatId || !chatToUpdate || chats.length === 0) {
      chatId = Date.now().toString();
      const newChat: Chat = {
        id: chatId,
        title: input.trim().slice(0, 30) || (selectedImage ? 'Image Analysis' : 'New Conversation'),
        messages: [],
        createdAt: new Date(),
      };
      setChats((prev) => [newChat, ...prev]);
      setCurrentChatId(chatId);
      chatToUpdate = newChat;
    }

    const userParts: MessagePart[] = [];
    if (selectedImage) {
      userParts.push({
        inlineData: {
          mimeType: selectedImage.mimeType,
          data: selectedImage.data
        }
      });
    }
    userParts.push({ text: input });

    const userMessage: Message = {
      role: 'user',
      parts: userParts,
      timestamp: new Date(),
    };

    // Update current chat messages
    setMessagesForChat(chatId, (prev) => [...prev, userMessage]);
    
    // Update title if it's the first user message (and not already set by creation)
    if (chatToUpdate.messages.length === 0 && currentChatId) {
      updateChatTitle(chatId, input.trim().slice(0, 30) || 'Image Analysis');
    }

    const currentInput = input;
    const currentImage = selectedImage;
    
    setInput('');
    setSelectedImage(null);
    setIsLoading(true);

    try {
      // Pass only the history BEFORE the current message
      const responseText = await sendMessage(currentInput, chatToUpdate.messages, currentImage || undefined);
      const aiMessage: Message = {
        role: 'model',
        parts: [{ text: responseText }],
        timestamp: new Date(),
      };
      
      setChats((prev) => {
        const updated = prev.map((chat) =>
          chat.id === chatId ? { ...chat, messages: [...chat.messages, aiMessage] } : chat
        );
        const current = updated.find(c => c.id === chatId);
        if (current) syncChatToBackend(current);
        return updated;
      });
    } catch (error: any) {
      const errorMessage: Message = {
        role: 'model',
        parts: [{ text: `Sorry, I encountered an error: ${error.message}. Please try again.` }],
        timestamp: new Date(),
      };
      setMessagesForChat(chatId!, (prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const setMessagesForChat = (chatId: string, updater: (prev: Message[]) => Message[]) => {
    setChats((prev) => {
      const updated = prev.map((chat) =>
        chat.id === chatId ? { ...chat, messages: updater(chat.messages) } : chat
      );
      const current = updated.find(c => c.id === chatId);
      if (current) syncChatToBackend(current);
      return updated;
    });
  };

  const updateChatTitle = (chatId: string, newTitle: string) => {
    setChats((prev) => {
      const updated = prev.map((chat) =>
        chat.id === chatId ? { ...chat, title: newTitle } : chat
      );
      const current = updated.find(c => c.id === chatId);
      if (current) syncChatToBackend(current);
      return updated;
    });
  };

  const startRenaming = (chatId: string, currentTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingChatId(chatId);
    setTempTitle(currentTitle);
  };

  const saveRename = (chatId: string) => {
    if (tempTitle.trim()) {
      updateChatTitle(chatId, tempTitle.trim());
    }
    setRenamingChatId(null);
  };

  const deleteChat = async (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`/api/chats/${chatId}`, { method: 'DELETE' });
      setChats((prev) => {
        const filtered = prev.filter((c) => c.id !== chatId);
        if (currentChatId === chatId) {
          setCurrentChatId(filtered.length > 0 ? filtered[0].id : null);
        }
        return filtered;
      });
    } catch (error) {
      console.error("Failed to delete chat:", error);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#fdf8e1] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="bg-white p-10 rounded-[2.5rem] shadow-2xl w-full max-w-md border border-[#00635d]/10"
        >
          <div className="flex flex-col items-center mb-10">
            <div className="w-24 h-24 bg-[#00635d] rounded-3xl flex items-center justify-center shadow-2xl shadow-[#00635d]/20 mb-6 rotate-3">
              <Cpu className="text-[#fdf8e1] w-14 h-14" />
            </div>
            <h1 className="text-4xl font-black text-[#00635d] tracking-tight">GITAM AI</h1>
            <p className="text-slate-500 text-sm font-bold mt-2 uppercase tracking-widest">&nbsp;</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="block text-[10px] font-black text-[#00635d] uppercase tracking-[0.2em] mb-2 ml-1">Username</label>
              <input 
                type="text" 
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-6 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-[#00635d]/10 focus:border-[#00635d] transition-all font-medium"
                placeholder="Enter username"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-[#00635d] uppercase tracking-[0.2em] mb-2 ml-1">Password</label>
              <div className="relative">
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-6 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-[#00635d]/10 focus:border-[#00635d] transition-all font-medium"
                  placeholder="••••••••"
                  required
                />
                <Lock className="absolute right-6 top-4.5 text-slate-300 w-5 h-5" />
              </div>
            </div>
            
            {loginError && (
              <p className="text-rose-500 text-xs font-bold ml-1 bg-rose-50 p-3 rounded-xl border border-rose-100">{loginError}</p>
            )}

            <button 
              type="submit"
              className="w-full py-5 bg-[#00635d] text-[#fdf8e1] rounded-2xl font-black text-lg hover:shadow-2xl hover:shadow-[#00635d]/30 transition-all active:scale-[0.97] mt-4"
            >
              Sign In
            </button>
          </form>

          <p className="text-center text-[10px] text-slate-400 mt-10 font-bold uppercase tracking-widest">
            &nbsp;
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#fdf8e1]/30 text-slate-900 font-sans overflow-hidden">
      {/* Sidebar Overlay for Mobile */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-[#00635d]/20 z-20 md:hidden backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ 
          width: isSidebarOpen ? '300px' : '0px',
          x: isSidebarOpen ? 0 : -300
        }}
        className={`fixed md:relative z-30 h-full bg-[#004d48] text-[#fdf8e1] flex flex-col shadow-2xl md:shadow-none overflow-hidden`}
      >
        <div className="p-5 flex flex-col h-full w-[300px]">
          <div className="flex items-center gap-3 mb-8 px-2">
            <div className="w-10 h-10 bg-[#fdf8e1] rounded-xl flex items-center justify-center shadow-lg">
              <Cpu className="text-[#00635d] w-6 h-6" />
            </div>
            <span className="font-black text-xl tracking-tight text-[#fdf8e1]">GITAM AI</span>
          </div>

          <button
            onClick={createNewChat}
            className="flex items-center gap-3 w-full p-4 bg-[#fdf8e1]/10 border border-[#fdf8e1]/10 rounded-2xl hover:bg-[#fdf8e1]/20 transition-all duration-300 mb-8 group shadow-lg"
          >
            <div className="w-8 h-8 bg-[#fdf8e1] rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
              <Plus size={20} className="text-[#00635d]" />
            </div>
            <span className="font-bold text-sm">New Session</span>
          </button>

          <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-2">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#fdf8e1]/50 font-black px-3 mb-4">Recent Activity</p>
            {chats.map((chat) => (
              <div
                key={chat.id}
                onClick={() => {
                  setCurrentChatId(chat.id);
                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                }}
                className={`group flex items-center gap-3 p-3.5 rounded-2xl cursor-pointer transition-all duration-300 ${
                  currentChatId === chat.id 
                    ? 'bg-[#00635d] text-[#fdf8e1] shadow-lg shadow-black/20 translate-x-1' 
                    : 'hover:bg-white/5 text-[#fdf8e1]/60 hover:text-[#fdf8e1]'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  currentChatId === chat.id ? 'bg-white/20' : 'bg-black/20'
                }`}>
                  <MessageSquare size={16} className={currentChatId === chat.id ? 'text-white' : 'text-[#fdf8e1]/40'} />
                </div>
                
                {renamingChatId === chat.id ? (
                  <div className="flex-1 flex items-center gap-1" onClick={e => e.stopPropagation()}>
                    <input
                      autoFocus
                      type="text"
                      value={tempTitle}
                      onChange={e => setTempTitle(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && saveRename(chat.id)}
                      onBlur={() => saveRename(chat.id)}
                      className="bg-black/20 text-white text-xs px-2 py-1 rounded border border-[#fdf8e1]/30 outline-none w-full"
                    />
                    <button onClick={() => saveRename(chat.id)} className="p-1 hover:text-emerald-400">
                      <Check size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="flex-1 text-xs truncate font-bold">{chat.title}</span>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => startRenaming(chat.id, chat.title, e)}
                        className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                        title="Rename"
                      >
                        <Edit2 size={12} />
                      </button>
                      <button
                        onClick={(e) => deleteChat(chat.id, e)}
                        className="p-1.5 hover:bg-rose-500/20 hover:text-rose-400 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="mt-auto pt-6 border-t border-[#fdf8e1]/10">
            <div className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5 group relative">
              <div className="w-10 h-10 bg-[#fdf8e1] rounded-xl flex items-center justify-center text-sm font-black text-[#00635d] shadow-lg">
                {username.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-xs font-black truncate text-white">{username}</p>
                <p className="text-[10px] text-[#fdf8e1]/60 font-bold uppercase tracking-wider">GITAM Member</p>
              </div>
              <button 
                onClick={handleLogout}
                className="p-2 hover:bg-rose-500/20 rounded-xl text-[#fdf8e1]/40 hover:text-rose-400 transition-all"
                title="Logout"
              >
                <LogOut size={18} />
              </button>
            </div>
          </div>
        </div>
      </motion.aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col relative min-w-0">
        {/* Header */}
        <header className="flex items-center justify-between px-6 py-4 bg-white/80 backdrop-blur-md border-b border-[#00635d]/10 shadow-sm z-10">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2.5 hover:bg-[#00635d]/5 rounded-xl text-[#00635d] transition-all active:scale-90"
            >
              <Menu size={22} />
            </button>
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-[#00635d]/60 uppercase tracking-[0.2em]">&nbsp;</span>
              <h1 className="font-black text-lg tracking-tight text-slate-900 truncate max-w-[200px] sm:max-w-md">
                {currentChat?.title}
              </h1>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <a 
              href="#" 
              className="p-2.5 text-slate-400 hover:text-[#00635d] hover:bg-[#00635d]/5 rounded-xl transition-all"
            >
              <Github size={22} />
            </a>
          </div>
        </header>

        {/* Chat Area */}
        <main className="flex-1 overflow-y-auto px-4 py-10 md:px-0 bg-gradient-to-b from-white to-[#fdf8e1]/20">
          <div className="max-w-3xl mx-auto space-y-8">
            {!currentChat || currentChat.messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-20 px-6">
                <motion.div 
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-24 h-24 bg-[#00635d] rounded-[2rem] flex items-center justify-center mb-8 shadow-2xl shadow-[#00635d]/20 rotate-6"
                >
                  <Sparkles size={48} className="text-[#fdf8e1]" />
                </motion.div>
                <h2 className="text-4xl font-black text-slate-900 mb-4 tracking-tight">How can I assist you today?</h2>
                <p className="text-slate-500 max-w-md font-medium text-lg leading-relaxed">
                  GITAM AI is here to help with academics, research, and technical queries.
                </p>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-12 w-full">
                  {[
                    "Explain Quantum Computing in simple terms",
                    "Help me write a Python script for data analysis",
                    "Summarize the latest trends in AI research",
                    "Draft an abstract for my research paper"
                  ].map((suggestion, i) => (
                    <button 
                      key={i}
                      onClick={() => setInput(suggestion)}
                      className="p-4 bg-white border-2 border-slate-100 rounded-2xl text-left text-sm font-bold text-slate-600 hover:border-[#00635d] hover:text-[#00635d] transition-all hover:shadow-xl hover:shadow-[#00635d]/5 group"
                    >
                      <span className="group-hover:translate-x-1 inline-block transition-transform">{suggestion}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {currentChat.messages.map((msg, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 20, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`flex gap-4 max-w-[90%] sm:max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div className={`w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center shadow-lg ${
                        msg.role === 'user' 
                          ? 'bg-[#00635d] text-[#fdf8e1]' 
                          : 'bg-white border-2 border-slate-100 text-[#00635d]'
                      }`}>
                        {msg.role === 'user' ? <User size={20} /> : <Cpu size={20} />}
                      </div>
                      <div className={`px-6 py-4 rounded-[1.5rem] shadow-xl border-2 ${
                        msg.role === 'user' 
                          ? 'bg-[#00635d] text-[#fdf8e1] border-[#004d48] rounded-tr-none' 
                          : 'bg-white text-slate-800 border-slate-100 rounded-tl-none'
                      }`}>
                        <div className="markdown-body text-sm sm:text-base leading-relaxed">
                          {msg.parts.map((part, pIndex) => (
                            <div key={pIndex}>
                              {part.inlineData && (
                                <div className="relative group mb-4">
                                  <img 
                                    src={`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`} 
                                    alt="Uploaded content" 
                                    className="max-w-full h-auto rounded-xl border-4 border-white/10 shadow-lg"
                                    referrerPolicy="no-referrer"
                                  />
                                </div>
                              )}
                              {part.text && <ReactMarkdown>{part.text}</ReactMarkdown>}
                            </div>
                          ))}
                        </div>
                        <div className={`flex items-center gap-2 mt-3 opacity-60 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <span className="text-[10px] font-black uppercase tracking-widest">
                            {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
            
            {isLoading && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-start"
              >
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-2xl bg-white border-2 border-slate-100 text-[#00635d] flex items-center justify-center shadow-lg">
                    <Cpu size={20} className="animate-bounce" />
                  </div>
                  <div className="bg-white border-2 border-slate-100 px-6 py-4 rounded-[1.5rem] rounded-tl-none shadow-xl flex items-center gap-3">
                    <div className="flex gap-1.5">
                      <span className="w-2 h-2 bg-[#00635d] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                      <span className="w-2 h-2 bg-[#00635d]/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                      <span className="w-2 h-2 bg-[#00635d]/30 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                    </div>
                    <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Analyzing</span>
                  </div>
                </div>
              </motion.div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </main>

        {/* Input Area */}
        <footer className="p-6 md:p-8 bg-white border-t border-slate-200">
          <div className="max-w-3xl mx-auto">
            {selectedImage && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 flex items-center gap-3 p-3 bg-[#00635d]/5 border-2 border-[#00635d]/10 rounded-2xl"
              >
                <div className="w-14 h-14 bg-white border-2 border-[#00635d]/20 rounded-xl overflow-hidden flex items-center justify-center shadow-md">
                  <img 
                    src={`data:${selectedImage.mimeType};base64,${selectedImage.data}`} 
                    alt="Preview" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="text-xs font-black text-[#00635d] truncate">{selectedImage.name}</p>
                  <p className="text-[10px] text-[#00635d]/60 font-black uppercase tracking-widest">Image Analysis Ready</p>
                </div>
                <button 
                  onClick={() => setSelectedImage(null)}
                  className="p-2 bg-white hover:bg-rose-50 rounded-xl text-slate-400 hover:text-rose-500 transition-all shadow-sm"
                >
                  <X size={18} />
                </button>
              </motion.div>
            )}
            
            <form 
              onSubmit={handleSend}
              className="relative flex items-center gap-3"
            >
              <div className="relative flex-1 group">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask GITAM AI..."
                  disabled={isLoading}
                  className="w-full pl-6 pr-32 py-5 bg-slate-50 border-2 border-slate-100 rounded-[2rem] focus:outline-none focus:ring-4 focus:ring-[#00635d]/10 focus:border-[#00635d] transition-all disabled:opacity-50 font-medium text-lg shadow-inner"
                />
                <div className="absolute right-3 top-2.5 flex items-center gap-2">
                  <input 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoading}
                    className="p-3 text-slate-400 hover:text-[#00635d] hover:bg-white rounded-2xl transition-all hover:shadow-md"
                    title="Upload Image"
                  >
                    <ImageIcon size={24} />
                  </button>
                  <button
                    type="submit"
                    disabled={(!input.trim() && !selectedImage) || isLoading}
                    className="p-3.5 bg-[#00635d] text-[#fdf8e1] rounded-2xl hover:shadow-xl hover:shadow-[#00635d]/20 disabled:opacity-50 disabled:hover:shadow-none transition-all active:scale-90"
                  >
                    {isLoading ? <Loader2 size={24} className="animate-spin" /> : <Send size={24} />}
                  </button>
                </div>
              </div>
            </form>
            <div className="flex justify-center gap-6 mt-4">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                &nbsp;
              </p>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                Secure & Confidential
              </p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
