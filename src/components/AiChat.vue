<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { useBudgetStore } from '../stores/budgetStore'
import { Send, Sparkles, User, HelpCircle } from 'lucide-vue-next'

const store = useBudgetStore()
const userInput = ref('')
const isTyping = ref(false)
const chatBodyRef = ref(null)

const presets = [
  "How much did I spend on Food?",
  "Add expense 45 for Netflix under Utilities",
  "Check my budget status",
  "Set Transport budget to 250"
]

const scrollToBottom = async () => {
  await nextTick()
  if (chatBodyRef.value) {
    chatBodyRef.value.scrollTop = chatBodyRef.value.scrollHeight
  }
}

onMounted(() => {
  scrollToBottom()
})

const sendPreset = (text) => {
  userInput.value = text
  submitMessage()
}

const submitMessage = () => {
  if (!userInput.value.trim()) return

  const rawInput = userInput.value.trim()
  userInput.value = ''

  // Add User Message
  store.chatMessages.push({
    id: `msg-${Date.now()}`,
    sender: 'user',
    text: rawInput,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  })
  
  scrollToBottom()
  isTyping.value = true

  // Simulate serverless AI processing delay (600ms)
  setTimeout(() => {
    isTyping.value = false
    const botReply = processNLP(rawInput)
    
    store.chatMessages.push({
      id: `msg-${Date.now() + 1}`,
      sender: 'bot',
      text: botReply,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    })
    
    scrollToBottom()
  }, 750)
}

// Client-side NLP Parsing Logic
const processNLP = (input) => {
  const normalized = input.toLowerCase().trim()
  
  // 1. ADD EXPENSE COMMAND
  // Match: "add expense 45 for netflix under utilities" or "add 45 netflix utilities"
  const addRegex = /(?:add expense|add)\s+(\d+(?:\.\d+)?)\s+(?:for\s+)?([a-zA-Z0-9\s_'-]+?)\s+(?:under|category|in)?\s+([a-zA-Z]+)/i
  const addMatch = normalized.match(addRegex)
  
  if (addMatch) {
    const amount = parseFloat(addMatch[1])
    const vendor = addMatch[2].replace(/\b\w/g, c => c.toUpperCase()).trim()
    const rawCategory = addMatch[3].trim()
    
    // Find closest category match
    const category = Object.keys(store.budgets).find(cat => 
      cat.toLowerCase() === rawCategory.toLowerCase()
    ) || 'Other'
    
    const newTx = store.addTransaction({
      vendor,
      amount,
      category,
      source_type: 'chat',
      notes: 'Logged via Assistant Chat interface'
    })
    
    return `Logged transaction **$${amount.toFixed(2)}** for **${vendor}** under **${category}**. Cloudflare D1 database state synced successfully! [Transaction ID: ${newTx.id}]`
  }

  // 2. SET BUDGET COMMAND
  // Match: "set food budget to 500" or "set budget food 500" or "budget food 500"
  const budgetRegex = /(?:set\s+)?(?:budget\s+)?([a-zA-Z]+)\s+(?:budget\s+)?(?:to\s+)?(\d+)/i
  const budgetMatch = normalized.match(budgetRegex)
  
  if (budgetMatch && (normalized.includes('set') || normalized.includes('budget'))) {
    const rawCategory = budgetMatch[1].trim()
    const limit = parseFloat(budgetMatch[2])
    
    const category = Object.keys(store.budgets).find(cat => 
      cat.toLowerCase() === rawCategory.toLowerCase()
    )
    
    if (category) {
      store.setBudget(category, limit)
      return `Target set! Your **${category}** monthly budget limit has been updated to **$${limit.toFixed(2)}**.`
    }
  }

  // 3. QUERY TOTAL OR SPECIFIC SPENDING
  // Match: "how much did i spend on food" or "food spending"
  if (normalized.includes('spend') || normalized.includes('outflow') || normalized.includes('cost')) {
    // Check if category is mentioned
    const category = Object.keys(store.budgets).find(cat => 
      normalized.includes(cat.toLowerCase())
    )
    
    if (category) {
      const spent = store.expensesByCategory[category] || 0
      const limit = store.budgets[category]
      const percent = Math.round((spent / limit) * 100)
      
      let assessment = "You are well within limits."
      if (percent >= 100) assessment = "⚠️ **WARNING**: You have exceeded this category's limit!"
      else if (percent >= 80) assessment = "⚠️ **NOTICE**: You are approaching the allocation limit."
      
      return `You have spent **$${spent.toFixed(2)}** on **${category}** this month. Your limit is **$${limit.toFixed(2)}** (${percent}% consumed).\n\n${assessment}`
    } else {
      // General spending check
      const total = store.totalExpenses
      return `Your total combined outflows across all categories is currently **$${total.toFixed(2)}**. View the Dashboard for full allocations.`
    }
  }

  // 4. BUDGET STATUS QUERY
  if (normalized.includes('status') || normalized.includes('summary') || normalized.includes('report') || normalized.includes('limits')) {
    let report = "### Current Budget Status Report:\n\n"
    Object.keys(store.budgets).forEach(cat => {
      const spent = store.expensesByCategory[cat] || 0
      const limit = store.budgets[cat]
      const percent = Math.round((spent / limit) * 100)
      const warning = spent > limit ? ' ⚠️ (Over limit)' : ''
      report += `* **${cat}**: $${spent.toFixed(2)} / $${limit.toFixed(2)} (${percent}%)${warning}\n`
    })
    return report
  }

  // 5. DEFAULT HELP / GREETING
  if (normalized.includes('hello') || normalized.includes('hi') || normalized.includes('help') || normalized.includes('hey')) {
    return "Hi there! I am your central finance assistant. Here are some options:\n\n" +
      "1. **Add item**: *'Add expense 18 for Uber under Transport'*\n" +
      "2. **Ask total**: *'How much did I spend on Food?'*\n" +
      "3. **Adjust target**: *'Set Entertainment budget to 300'*\n" +
      "4. **Full status**: *'Show budget status'*"
  }

  return "I'm not sure I understood that command. To log an expense, try: *'Add expense [amount] for [vendor] under [category]'*. To audit your spending, try: *'How much did I spend on Food?'*."
}
</script>

<template>
  <div class="chat-container">
    <header class="chat-header">
      <div>
        <h1 class="text-gradient-primary">Assistant Command Center</h1>
        <p class="subtitle">Natural Language interface for your Financial Journal</p>
      </div>
    </header>

    <div class="chat-layout">
      <!-- Main Chat Area -->
      <div class="glass-panel chat-interface">
        <!-- Messages scroll area -->
        <div ref="chatBodyRef" class="chat-messages">
          <div 
            v-for="msg in store.chatMessages" 
            :key="msg.id" 
            class="message-wrapper"
            :class="msg.sender === 'user' ? 'wrapper-user' : 'wrapper-bot'"
          >
            <!-- Avatar -->
            <div class="avatar" :class="msg.sender === 'user' ? 'avatar-user' : 'avatar-bot'">
              <Sparkles v-if="msg.sender === 'bot'" class="avatar-icon" />
              <User v-else class="avatar-icon" />
            </div>

            <!-- Message bubble -->
            <div class="message-bubble" :class="msg.sender === 'user' ? 'bubble-user' : 'bubble-bot'">
              <div class="message-text" v-html="msg.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>')"></div>
              <span class="message-time">{{ msg.timestamp }}</span>
            </div>
          </div>

          <!-- Typing indicator -->
          <div class="message-wrapper wrapper-bot" v-if="isTyping">
            <div class="avatar avatar-bot">
              <Sparkles class="avatar-icon animate-pulse" />
            </div>
            <div class="message-bubble bubble-bot typing-bubble">
              <div class="typing-indicator">
                <span></span><span></span><span></span>
              </div>
            </div>
          </div>
        </div>

        <!-- Suggestions Tags -->
        <div class="presets-row">
          <button 
            v-for="preset in presets" 
            :key="preset" 
            @click="sendPreset(preset)" 
            class="preset-tag glass-panel"
          >
            {{ preset }}
          </button>
        </div>

        <!-- Chat Input Form -->
        <form @submit.prevent="submitMessage" class="chat-input-form">
          <input 
            v-model="userInput" 
            type="text" 
            placeholder="Ask a question or log a transaction... (e.g. 'spent on groceries')" 
            class="chat-input-field"
            :disabled="isTyping"
          />
          <button type="submit" class="btn-primary send-btn" :disabled="!userInput.trim() || isTyping">
            <Send class="send-icon" />
          </button>
        </form>
      </div>

      <!-- Quick Reference Sidebar -->
      <div class="glass-panel reference-sidebar">
        <h3 class="sidebar-title flex-center-y">
          <HelpCircle class="sidebar-title-icon" />
          Quick Help
        </h3>
        <p class="sidebar-description">Talk to the assistant to instantly query, log, or manage limits without form clicks.</p>
        
        <div class="help-section">
          <h4 class="help-section-title">Logging Expenses</h4>
          <code class="code-example">Add expense [amount] for [vendor] under [category]</code>
          <p class="example-desc">Example: <em>"Add expense 12.50 for Starbucks under Food"</em></p>
        </div>

        <div class="help-section">
          <h4 class="help-section-title">Budget Allocation</h4>
          <code class="code-example">Set [category] budget to [amount]</code>
          <p class="example-desc">Example: <em>"Set Food budget to 500"</em></p>
        </div>

        <div class="help-section">
          <h4 class="help-section-title">Analysis Queries</h4>
          <code class="code-example">How much did I spend on [category]?</code>
          <p class="example-desc">Example: <em>"spent on shopping"</em> or <em>"budget status"</em></p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.chat-header {
  display: flex;
  justify-content: space-between;
}

.subtitle {
  color: var(--color-text-secondary);
  font-size: 14px;
  margin-top: 4px;
}

.chat-layout {
  display: grid;
  grid-template-columns: 1fr 300px;
  gap: 24px;
  height: calc(100vh - 220px);
}

@media (max-width: 1024px) {
  .chat-layout {
    grid-template-columns: 1fr;
    height: auto;
  }
  .reference-sidebar {
    display: none;
  }
}

.chat-interface {
  display: flex;
  flex-direction: column;
  padding: 16px;
  height: 100%;
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-height: calc(100% - 130px);
}

/* Scroll adjustments for layout compatibility on desktop */
@media (max-width: 1024px) {
  .chat-messages {
    max-height: 400px;
  }
}

.message-wrapper {
  display: flex;
  gap: 12px;
  max-width: 80%;
}

.wrapper-user {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.wrapper-bot {
  align-self: flex-start;
}

.avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid var(--glass-border);
}

.avatar-bot {
  background: rgba(139, 92, 246, 0.1);
  color: var(--accent-purple);
  box-shadow: 0 0 10px rgba(139, 92, 246, 0.2);
}

.avatar-user {
  background: rgba(6, 182, 212, 0.1);
  color: var(--accent-cyan);
  box-shadow: 0 0 10px rgba(6, 182, 212, 0.2);
}

.avatar-icon {
  width: 16px;
  height: 16px;
}

.message-bubble {
  padding: 12px 16px;
  border-radius: var(--radius-md);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.bubble-bot {
  background: rgba(255,255,255,0.02);
  border: 1px solid var(--glass-border);
  color: var(--color-text-primary);
  border-top-left-radius: 0;
}

.bubble-user {
  background: var(--primary-gradient);
  color: #fff;
  border-top-right-radius: 0;
  box-shadow: 0 4px 14px rgba(139, 92, 246, 0.3);
}

.message-text {
  font-size: 14px;
  line-height: 1.5;
  word-break: break-word;
}

.message-text :deep(strong) {
  font-weight: 700;
}

.message-time {
  font-size: 10px;
  color: var(--color-text-muted);
  align-self: flex-end;
}

.bubble-user .message-time {
  color: rgba(255, 255, 255, 0.6);
}

/* Typing dot loader */
.typing-bubble {
  padding: 16px;
}

.typing-indicator {
  display: flex;
  gap: 4px;
  align-items: center;
  height: 8px;
}

.typing-indicator span {
  width: 6px;
  height: 6px;
  background-color: var(--color-text-secondary);
  border-radius: 50%;
  animation: bounce-subtle 1.2s infinite ease-in-out;
}

.typing-indicator span:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-indicator span:nth-child(3) {
  animation-delay: 0.4s;
}

/* Presets Bar */
.presets-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 12px 6px;
  white-space: nowrap;
}

.presets-row::-webkit-scrollbar {
  height: 4px;
}

.preset-tag {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--glass-border);
  color: var(--color-text-secondary);
  padding: 8px 14px;
  border-radius: 20px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.preset-tag:hover {
  background: rgba(139, 92, 246, 0.08);
  border-color: rgba(139, 92, 246, 0.3);
  color: var(--color-text-primary);
  transform: translateY(-1px);
}

/* Chat Form input */
.chat-input-form {
  display: flex;
  gap: 12px;
  margin-top: auto;
}

.chat-input-field {
  flex: 1;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  color: var(--color-text-primary);
  padding: 14px 18px;
  outline: none;
  font-size: 14px;
  transition: all 0.2s ease;
}

.chat-input-field:focus {
  border-color: var(--accent-purple);
  box-shadow: 0 0 10px rgba(139, 92, 246, 0.1);
  background: rgba(255, 255, 255, 0.05);
}

.send-btn {
  width: 50px;
  height: 50px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
}

.send-icon {
  width: 18px;
  height: 18px;
}

/* Sidebar Info panel */
.reference-sidebar {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow-y: auto;
}

.sidebar-title {
  font-size: 16px;
  color: var(--color-text-primary);
  gap: 8px;
  border-bottom: 1px solid var(--glass-border);
  padding-bottom: 12px;
}

.flex-center-y {
  display: flex;
  align-items: center;
}

.sidebar-title-icon {
  width: 18px;
  height: 18px;
  color: var(--accent-purple);
}

.sidebar-description {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}

.help-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.help-section-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-primary);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.code-example {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--glass-border);
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 11px;
  color: var(--accent-cyan);
  font-family: monospace;
  word-break: break-all;
}

.example-desc {
  font-size: 11px;
  color: var(--color-text-muted);
}
</style>
