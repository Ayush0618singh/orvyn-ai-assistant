
"use client";

import Link from "next/link";
import {
  useCallback,
  useState,
} from "react";

import ChatInterface from "@/components/chat/ChatInterface";
import CommandActionWorkspace from "@/components/command-center/CommandActionWorkspace";
import { useAuth } from "@/contexts/AuthContext";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import styles from "./OrvynHomeDashboard.module.css";
import ExternalAppLauncher from "@/components/command-center/ExternalAppLauncher";

type ViewMode = "command" | "chat";
type VoiceLanguage = "en-IN" | "hi-IN";

type QuickCommand = {
  icon: string;
  title: string;
  command?: string;
  description: string;
  action: "prepare" | "chat";
};

const quickCommands: QuickCommand[] = [
  {
    icon: "▶",
    title: "YouTube",
    command: "YouTube par Arijit Singh ke songs search karo",
    description: "Find music and videos",
    action: "prepare",
  },
  {
    icon: "⌕",
    title: "Web Search",
    command: "Google par Python tutorials search karo",
    description: "Search the web",
    action: "prepare",
  },
  {
    icon: "✦",
    title: "AI Chat",
    description: "Open conversational workspace",
    action: "chat",
  },
];

const modules = [
  {
    icon: "◎",
    title: "Personal Memory",
    description: "Review saved memories",
    href: "/memories",
  },
  {
    icon: "⌘",
    title: "Agent Workspace",
    description: "Plan and inspect agent tasks",
    href: "/agent-workspace",
  },
  {
    icon: "↗",
    title: "Agent Executions",
    description: "Review execution history",
    href: "/agent-executions",
  },
  {
    icon: "⚙",
    title: "Tools & Approvals",
    description: "Review controlled actions",
    href: "/tool-approvals",
  },
];

function PanelHeading({
  eyebrow,
  title,
  code,
}: {
  eyebrow: string;
  title: string;
  code?: string;
}) {
  return (
    <div className={styles.panelHeading}>
      <div>
        <span className={styles.panelKicker}>{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {code ? <span className={styles.panelCode}>{code}</span> : null}
    </div>
  );
}

function CoreVisual({
  listening,
  speaking,
}: {
  listening: boolean;
  speaking: boolean;
}) {
  const state = listening
    ? "LISTENING"
    : speaking
      ? "SPEAKING"
      : "READY WHEN YOU ARE";

  return (
    <div className={styles.corePanel}>
      <div className={styles.coreTopline}>
        <span>ORVYN INTELLIGENCE CORE</span>
        <span className={styles.liveIndicator}>
          <span className={styles.liveDot} />
          INTERFACE READY
        </span>
      </div>

      <div className={styles.coreScene} aria-label="ORVYN animated AI core">
        <div className={styles.coreGrid} />
        <div className={styles.coreHalo} />
        <div className={styles.coreOrbitOuter}>
          <span className={styles.orbitPoint} />
        </div>
        <div className={styles.coreOrbitMiddle} />
        <div className={styles.coreOrbitInner} />

        <div
          className={`${styles.coreOrb} ${
            listening
              ? styles.coreListening
              : speaking
                ? styles.coreSpeaking
                : ""
          }`}
        >
          <div className={styles.coreOrbInner}>
            <span className={styles.coreEye} />
            <span className={styles.coreEye} />
          </div>
          <span className={styles.coreOrbName}>ORVYN</span>
          <span className={styles.coreOrbTag}>PERSONAL AI</span>
        </div>

        <span className={`${styles.orbitLabel} ${styles.orbitLabelTop}`}>
          UNDERSTAND
        </span>
        <span className={`${styles.orbitLabel} ${styles.orbitLabelRight}`}>
          EXECUTE
        </span>
        <span className={`${styles.orbitLabel} ${styles.orbitLabelLeft}`}>
          REASON
        </span>
      </div>

      <div className={styles.coreState}>
        <span className={styles.liveDot} />
        {state}
      </div>

      <p className={styles.coreDescription}>
        THINK CLEARLY. PLAN CAREFULLY. ACT SECURELY.
      </p>
    </div>
  );
}

export default function OrvynHomeDashboard() {
  const { user, logout } = useAuth();

  const [view, setView] = useState<ViewMode>("command");
  const [language, setLanguage] = useState<VoiceLanguage>("hi-IN");
  const [command, setCommand] = useState("");
  const [lastTranscript, setLastTranscript] = useState("");
  const [notice, setNotice] = useState(
    "Enter a command or speak to ORVYN. Review proposed actions before confirming.",
  );

  const handleTranscript = useCallback((transcript: string) => {
    setCommand(transcript);
    setLastTranscript(transcript);
    setNotice("Voice input received. Review your command before proceeding.");
  }, []);

  const handleVoiceError = useCallback((message: string) => {
    setNotice(`Voice input unavailable: ${message}`);
  }, []);

  const {
    isListening,
    isSupported: speechRecognitionSupported,
    startListening,
    stopListening,
  } = useSpeechRecognition({
    language,
    onTranscript: handleTranscript,
    onError: handleVoiceError,
  });

  const {
    speak,
    stopSpeaking,
    isSpeaking,
    isSupported: speechSynthesisSupported,
  } = useSpeechSynthesis();

  const speakText = useCallback(
    (text: string) => {
      if (!speechSynthesisSupported) {
        setNotice("Voice output is not supported by this browser.");
        return;
      }

      speak(text, {
        language,
        rate: 0.95,
        pitch: 1,
        volume: 1,
      });
    },
    [language, speak, speechSynthesisSupported],
  );

  const handleQuickCommand = useCallback((item: QuickCommand) => {
    if (item.action === "chat") {
      setView("chat");
      return;
    }

    if (!item.command) return;

    setView("command");
    setCommand(item.command);
    setNotice(`${item.title} command prepared. Review it before confirming.`);

    window.requestAnimationFrame(() => {
      document
        .getElementById("orvyn-command-workspace-input")
        ?.focus({ preventScroll: true });
    });
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await logout();
    } catch {
      setNotice("Sign out failed. Please try again.");
    }
  }, [logout]);

  if (view === "chat") {
    return (
      <main className={styles.chatMode}>
        <header className={styles.chatTopbar}>
          <Link href="/" className={styles.brand}>
            <span className={styles.brandMark}>◈</span>
            <span>
              <strong>ORVYN</strong>
              <small>CHAT WORKSPACE</small>
            </span>
          </Link>

          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setView("command")}
          >
            ← Command Center
          </button>
        </header>

        <div className={styles.chatBody}>
          <ChatInterface />
        </div>
      </main>
    );
  }

  const initial = (user?.email?.[0] ?? "U").toUpperCase();

  return (
    <main className={styles.shell}>
      <div className={styles.ambientGlow} aria-hidden="true" />

      <aside className={styles.sidebar}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark}>◈</span>
          <span>
            <strong>ORVYN</strong>
            <small>YOUR AI OPERATING SYSTEM</small>
          </span>
        </Link>

        <div className={styles.sidebarLabel}>COMMAND SYSTEM</div>

        <nav className={styles.navigation} aria-label="Main navigation">
          <Link
            href="/command-center"
            className={`${styles.navItem} ${styles.navItemActive}`}
            aria-current="page"
          >
            <span>◈</span> Command Center
          </Link>

          <button
            type="button"
            className={styles.navItem}
            onClick={() => setView("chat")}
          >
            <span>◉</span> Chat Workspace
          </button>

          {modules.map((module) => (
            <Link
              key={module.href}
              href={module.href}
              className={styles.navItem}
            >
              <span>{module.icon}</span>
              {module.title}
            </Link>
          ))}

          <Link href="/documents" className={styles.navItem}>
            <span>▤</span>
            Knowledge Workspace
          </Link>
        </nav>

        <div className={styles.sidebarSpacer} />

        <div className={styles.securityCard}>
          <span className={styles.securityIcon}>⬡</span>
          <strong>SECURITY FIRST</strong>
          <p>Review external actions before approving execution.</p>
        </div>

        <div className={styles.profile}>
          <span className={styles.avatar}>{initial}</span>
          <span className={styles.profileText}>
            <strong>{user?.email ?? "ORVYN User"}</strong>
            <small>Authenticated session</small>
          </span>
          <button
            type="button"
            className={styles.logoutButton}
            onClick={() => void handleLogout()}
            aria-label="Sign out"
            title="Sign out"
          >
            ↪
          </button>
        </div>
      </aside>

      <section className={styles.mainArea}>
        <header className={styles.topbar}>
          <div>
            <p className={styles.eyebrow}>PERSONAL MULTILINGUAL AI</p>
            <h1>
              Command <span>Center</span>
            </h1>
            <p className={styles.subtitle}>
              Your intelligence. Your tools. Your control.
            </p>
          </div>

          <div className={styles.topbarRight}>
            <div className={styles.connectionPill}>
              <span className={styles.liveDot} />
              UI READY
            </div>

            <label className={styles.languageCompact}>
              <span>VOICE</span>
              <select
                value={language}
                onChange={(event) =>
                  setLanguage(event.target.value as VoiceLanguage)
                }
                aria-label="Voice language"
              >
                <option value="hi-IN">Hindi</option>
                <option value="en-IN">English</option>
              </select>
            </label>

            <span className={styles.avatar}>{initial}</span>
          </div>
        </header>

        <div className={styles.dashboard}>
          <section className={styles.welcomeRow}>
            <div>
              <p className={styles.eyebrow}>YOUR PERSONAL AGENT</p>
              <h2>Think clearly. Act securely.</h2>
              <p className={styles.subtitle}>
                Talk naturally, prepare tasks and manage your AI workspace.
              </p>
            </div>

            <div className={styles.sessionPill}>
              <span className={styles.liveDot} />
              SESSION ACTIVE
            </div>
          </section>

          <section className={styles.primaryGrid}>
            <div className={styles.column}>
              <article className={`${styles.panel} ${styles.statusPanel}`}>
                <PanelHeading
                  eyebrow="SYSTEM STATUS"
                  title="System overview"
                  code="SYS-01"
                />

                <div className={styles.statusItem}>
                  <span className={styles.statusGlyph}>◉</span>
                  <span>
                    <strong>Frontend</strong>
                    <small>Dashboard loaded</small>
                  </span>
                  <span className={styles.statusPill}>READY</span>
                </div>

                <div className={styles.statusItem}>
                  <span className={styles.statusGlyph}>⌁</span>
                  <span>
                    <strong>Voice input</strong>
                    <small>
                      {speechRecognitionSupported
                        ? "Browser supported"
                        : "Not supported by browser"}
                    </small>
                  </span>
                  <span
                    className={`${styles.statusPill} ${
                      speechRecognitionSupported ? "" : styles.statusWarning
                    }`}
                  >
                    {speechRecognitionSupported ? "READY" : "LIMITED"}
                  </span>
                </div>

                <div className={styles.statusItem}>
                  <span className={styles.statusGlyph}>♫</span>
                  <span>
                    <strong>Voice output</strong>
                    <small>
                      {speechSynthesisSupported
                        ? "Browser supported"
                        : "Not supported by browser"}
                    </small>
                  </span>
                  <span className={styles.statusPill}>
                    {speechSynthesisSupported ? "READY" : "LIMITED"}
                  </span>
                </div>

                <p className={styles.panelNote}>
                  Backend health is shown separately from browser capabilities.
                </p>
              </article>

              <article className={styles.panel}>
                <PanelHeading
                  eyebrow="PERSONAL KNOWLEDGE"
                  title="Memory"
                  code="MEM-01"
                />

                <div className={styles.featureVisual}>
                  <div className={styles.memoryGlyph}>◎</div>
                  <div>
                    <strong>Your personal context</strong>
                    <p>Manage saved information and preferences.</p>
                  </div>
                </div>

                <Link href="/memories" className={styles.panelLink}>
                  Open Memory Center <span>↗</span>
                </Link>
              </article>

              <article className={styles.panel}>
                <PanelHeading
                  eyebrow="CONNECTED WORKSPACE"
                  title="Tools"
                />

                <div className={styles.toolChips}>
                  <span>Web</span>
                  <span>Agent plans</span>
                  <span>Approvals</span>
                  <span>Executions</span>
                </div>

                <Link href="/tool-approvals" className={styles.panelLink}>
                  Review tool approvals <span>↗</span>
                </Link>
              </article>
            </div>

            <div className={styles.column}>
              <CoreVisual listening={isListening} speaking={isSpeaking} />

              <article className={styles.panel}>
                <PanelHeading
                  eyebrow="VOICE INTERFACE"
                  title="Talk to ORVYN"
                  code="VOICE-01"
                />

                <div
                  className={`${styles.voiceVisualizer} ${
                    isListening ? styles.voiceVisualizerActive : ""
                  }`}
                  aria-hidden="true"
                >
                  {Array.from({ length: 29 }, (_, index) => (
                    <span
                      key={index}
                      style={{
                        height: `${12 + ((index * 17 + 13) % 37)}px`,
                        animationDelay: `${(index % 8) * -0.13}s`,
                      }}
                    />
                  ))}
                </div>

                <div className={styles.voiceButtons}>
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={isListening ? stopListening : startListening}
                    disabled={!speechRecognitionSupported}
                  >
                    {isListening ? "■ Stop listening" : "🎙 Start speaking"}
                  </button>

                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() =>
                      isSpeaking
                        ? stopSpeaking()
                        : speakText(
                            language === "hi-IN"
                              ? "Namaste! Main ORVYN hoon."
                              : "Hello! I am ORVYN.",
                          )
                    }
                    disabled={!speechSynthesisSupported}
                  >
                    {isSpeaking ? "Stop voice" : "Test voice"}
                  </button>
                </div>

                <p className={styles.panelNote}>
                  Review recognised text before preparing an action.
                </p>
              </article>
            </div>

            <div className={styles.column}>
              <article className={styles.panel}>
                <PanelHeading
                  eyebrow="AGENT OPERATIONS"
                  title="Agent workspace"
                  code="AGT-01"
                />

                <div className={styles.featureVisual}>
                  <div className={styles.agentGlyph}>⌘</div>
                  <div>
                    <strong>Plan · Review · Execute</strong>
                    <p>Open task plans and inspect recorded executions.</p>
                  </div>
                </div>

                <Link href="/agent-workspace" className={styles.panelLink}>
                  Open Agent Workspace <span>↗</span>
                </Link>

                <Link href="/agent-executions" className={styles.panelLink}>
                  View execution history <span>↗</span>
                </Link>
              </article>

              <article className={styles.panel}>
                <PanelHeading
                  eyebrow="RAG KNOWLEDGE"
                  title="Document library"
                  code="RAG-01"
                />

                <div className={styles.featureVisual}>
                  <div className={styles.ragGlyph}>▤</div>
                  <div>
                    <strong>Grounded AI answers</strong>
                    <p>Browse indexed documents and search their contents.</p>
                  </div>
                </div>

                <Link href="/documents" className={styles.panelLink}>
                  Open Knowledge Workspace <span>↗</span>
                </Link>

                <p className={styles.panelNote}>
                  Your document library is separate from your personal memories.
                </p>
              </article>

              <article className={styles.panel}>
                <PanelHeading
                  eyebrow="CONTROLLED AUTOMATION"
                  title="Approvals"
                  code="SEC-01"
                />

                <p className={styles.panelDescription}>
                  Review protected actions before execution. A preview alone
                  does not authorize an action.
                </p>

                <Link href="/tool-approvals" className={styles.panelLink}>
                  Review pending approvals <span>↗</span>
                </Link>
              </article>
            </div>
          </section>

          <section className={styles.workspaceSection}>
            <article className={`${styles.panel} ${styles.commandPanel}`}>
              <PanelHeading
                eyebrow="ORVYN COMMAND ENGINE"
                title="Command & Action Workspace"
                code="CMD-01"
              />

              <p className={styles.panelDescription}>
                Describe your request naturally. ORVYN prepares a command
                preview before supported actions run.
              </p>

              <CommandActionWorkspace
                command={command}
                onCommandChange={setCommand}
                onOpenChat={() => setView("chat")}
                onSpeak={speakText}
              />

              {lastTranscript ? (
                <div className={styles.transcript}>
                  <span>LAST VOICE INPUT</span>
                  <p>{lastTranscript}</p>
                </div>
              ) : null}

              <p className={styles.notice} role="status" aria-live="polite">
                <span className={styles.liveDot} />
                {notice}
              </p>
            </article>
          </section>

          <section className={styles.bottomGrid}>
            <article className={styles.panel}>
              <PanelHeading
                eyebrow="FAST ACCESS"
                title="Quick commands"
              />

              <div className={styles.quickGrid}>
                {quickCommands.map((item) => (
                  <button
                    type="button"
                    key={item.title}
                    className={styles.quickCard}
                    onClick={() => handleQuickCommand(item)}
                  >
                    <span className={styles.quickIcon}>{item.icon}</span>
                    <span className={styles.quickCopy}>
                      <strong>{item.title}</strong>
                      <small>{item.description}</small>
                    </span>
                    <span className={styles.quickArrow}>↗</span>
                  </button>
                ))}
              </div>
            </article>

            <article className={styles.panel}>
              <PanelHeading
                eyebrow="SYSTEM MODULES"
                title="Your workspace"
              />

              <div className={styles.moduleGrid}>
                {modules.map((module) => (
                  <Link
                    key={module.href}
                    href={module.href}
                    className={styles.moduleCard}
                  >
                    <span className={styles.moduleIcon}>{module.icon}</span>
                    <span>
                      <strong>{module.title}</strong>
                      <small>{module.description}</small>
                    </span>
                  </Link>
                ))}

                <Link href="/documents" className={styles.moduleCard}>
                  <span className={styles.moduleIcon}>▤</span>
                  <span>
                    <strong>Knowledge Workspace</strong>
                    <small>Browse indexed documents</small>
                  </span>
                </Link>
              </div>
            </article>
          </section>

          <section className={styles.workspaceSection}>
            <ExternalAppLauncher />
          </section>

          <footer className={styles.footer}>
            <span>ORVYN · PERSONAL MULTILINGUAL AGENTIC AI</span>
            <span>UNDERSTAND · THINK · PLAN · ACT</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
