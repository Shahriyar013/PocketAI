import { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard, ArrowLeftRight, Wallet, Target,
  ChartNoAxesCombined, Settings, Plus, Search,
  Bell, Menu, X, TrendingUp, TrendingDown,
  Utensils, Bus, ShoppingBag, Briefcase,
  Trash2, PiggyBank, Sparkles,
  CalendarDays, LogOut, Pencil, AlertTriangle, CheckCircle2, Bot, Send, MessageCircle, LoaderCircle
} from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area,
  XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts'
import './App.css'
import { supabase } from './lib/supabase'
const initialCategories = {
  income: ['বেতন', 'ব্যবসা', 'ফ্রিল্যান্সিং', 'বাসা থেকে টাকা', 'ধার নেওয়া', 'ধার ফেরত পাওয়া', 'অন্যান্য আয়'],
  expense: ['খাবার', 'যাতায়াত', 'কেনাকাটা', 'বিল', 'শিক্ষা', 'বাইরের খরচ', 'বাসায় টাকা পাঠানো', 'ধার দেওয়া', 'ধার ফেরত দেওয়া', 'অন্যান্য ব্যয়']
}
const money = value => new Intl.NumberFormat('bn-BD', {
  style: 'currency',
  currency: 'BDT',
  maximumFractionDigits: 0
}).format(value)
const MAX_AMOUNT = 1000000000
function getLocalDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const today = getLocalDateString()
function isValidAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 && amount <= MAX_AMOUNT
}
function isValidText(value, maxLength = 100) {
  return typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
}
function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
}
function App() {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  function clearAuthForm() {
    setAuthForm({ name: '', email: '', password: '' })
  }
  const [authMessage, setAuthMessage] = useState('')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [transactions, setTransactions] = useState([])
  const [wallets, setWallets] = useState([])
  const [walletTransfers, setWalletTransfers] = useState([])
  const [showTransfer, setShowTransfer] = useState(false)
  const [editingTransferId, setEditingTransferId] = useState(null)
  const [transferForm, setTransferForm] = useState({ fromWalletId: '', toWalletId: '', amount: '', date: today, note: '' })
  const [showWallet, setShowWallet] = useState(false)
  const [editingWalletId, setEditingWalletId] = useState(null)
  const [walletForm, setWalletForm] = useState({ name: '', wallet_type: 'cash', opening_balance: '0' })
  const [budgets, setBudgets] = useState([])
  const [goals, setGoals] = useState([])
  const [recurringTransactions, setRecurringTransactions] = useState([])
  const [showRecurring, setShowRecurring] = useState(false)
  const [editingRecurringId, setEditingRecurringId] = useState(null)
  const [recurringBusyId, setRecurringBusyId] = useState(null)
  const [categories] = useState(initialCategories)
  const [activePage, setActivePage] = useState('dashboard')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [showTransaction, setShowTransaction] = useState(false)
  const [showBudget, setShowBudget] = useState(false)
  const [showGoal, setShowGoal] = useState(false)
  const [editingTransactionId, setEditingTransactionId] = useState(null)
  const [editingBudgetId, setEditingBudgetId] = useState(null)
  const [editingGoalId, setEditingGoalId] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [calendarMonth, setCalendarMonth] = useState(today.slice(0, 7))
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(today)
  const [notice, setNotice] = useState('')
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [readNotifications, setReadNotifications] = useState([])
  const [form, setForm] = useState({
    title: '',
    type: 'expense',
    category: 'খাবার',
    amount: '',
    date: today,
    walletId: ''
  })
  const [budgetForm, setBudgetForm] = useState({
    category: 'খাবার',
    amount: ''
  })
  const [goalForm, setGoalForm] = useState({
    title: '',
    target: ''
  })
  const [recurringForm, setRecurringForm] = useState({
    title: '', type: 'expense', category: 'বিল', amount: '',
    frequency: 'monthly', next_due_date: today
  })
  const notify = message => {
    setNotice(message)
    setTimeout(() => setNotice(''), 2800)
  }
  // AUTH SESSION
  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      if (error) setAuthError(error.message)
      setSession(data?.session ?? null)
      setAuthLoading(false)
    })
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthError('')
      setAuthMessage('')
      if (!nextSession) {
        clearAuthForm()
        setAuthMode('login')
      }
    })
    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])
  // LOAD CLOUD DATA
  useEffect(() => {
    if (!session?.user) {
      setTransactions([])
      setWallets([])
      setWalletTransfers([])
      setBudgets([])
      setGoals([])
      setRecurringTransactions([])
      return
    }
    let active = true
    async function loadCloudData() {
      setDataLoading(true)
      const userId = session.user.id
      const [txResult, budgetResult, goalResult, recurringResult, walletResult, transferResult] = await Promise.all([
        supabase
          .from('transactions')
          .select('*')
          .eq('user_id', userId)
          .order('transaction_date', { ascending: false }),
        supabase
          .from('budgets')
          .select('*')
          .eq('user_id', userId)
          .eq('month', `${month}-01`),
        supabase
          .from('savings_goals')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: true }),
        supabase
          .from('recurring_transactions')
          .select('*')
          .eq('user_id', userId)
          .order('next_due_date', { ascending: true }),
        supabase
          .from('wallets')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: true }),
        supabase
          .from('wallet_transfers')
          .select('*')
          .eq('user_id', userId)
          .order('transfer_date', { ascending: false })
      ])
      if (!active) return
      const firstError =
        txResult.error || budgetResult.error || goalResult.error || recurringResult.error || walletResult.error || transferResult.error
      if (firstError) {
        notify(`ডেটা লোড করা যায়নি: ${firstError.message}`)
      } else {
        setTransactions((txResult.data || []).map(row => ({
          id: row.id,
          title: row.title,
          type: row.type,
          category: row.category || 'অন্যান্য',
          amount: Number(row.amount),
          date: row.transaction_date,
          walletId: row.wallet_id || ''
        })))
        setBudgets((budgetResult.data || []).map(row => ({
          id: row.id,
          category: row.category,
          amount: Number(row.amount)
        })))
        setGoals((goalResult.data || []).map(row => ({
          id: row.id,
          title: row.name,
          target: Number(row.target_amount),
          saved: Number(row.current_amount)
        })))
        setRecurringTransactions((recurringResult.data || []).map(row => ({
          id: row.id, title: row.title, type: row.type,
          category: row.category, amount: Number(row.amount),
          frequency: row.frequency, next_due_date: row.next_due_date,
          is_active: row.is_active
        })))
        setWallets((walletResult.data || []).map(row => ({
          id: row.id,
          name: row.name,
          wallet_type: row.wallet_type,
          opening_balance: Number(row.opening_balance || 0)
        })))
        setWalletTransfers((transferResult.data || []).map(row => ({
          id: row.id, fromWalletId: row.from_wallet_id, toWalletId: row.to_wallet_id,
          amount: Number(row.amount), date: row.transfer_date, note: row.note || ''
        })))
      }
      setDataLoading(false)
    }
    loadCloudData()
    return () => {
      active = false
    }
  }, [session?.user?.id, month])
  // LOGIN AND REGISTER
  async function handleAuthSubmit(e) {
    e.preventDefault()
    setAuthError('')
    setAuthMessage('')
    if (!authForm.email.trim() || !authForm.password) {
      setAuthError('ইমেইল ও পাসওয়ার্ড লিখো।')
      return
    }
    if (authForm.password.length < 6) {
      setAuthError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।')
      return
    }
    setAuthBusy(true)
    try {
      if (authMode === 'signup') {
        if (!authForm.name.trim()) {
          setAuthError('তোমার নাম লিখো।')
          return
        }
        const { data, error } = await supabase.auth.signUp({
          email: authForm.email.trim(),
          password: authForm.password,
          options: {
            data: { full_name: authForm.name.trim() }
          }
        })
        if (error) throw error
        if (data.session) {
          clearAuthForm()
          setAuthMessage('অ্যাকাউন্ট তৈরি হয়েছে। স্বাগতম!')
        } else {
          clearAuthForm()
          setAuthMessage(
            'অ্যাকাউন্ট তৈরি হয়েছে। ইমেইলে পাঠানো verification link-এ ক্লিক করে তারপর Login করো।'
          )
          setAuthMode('login')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authForm.email.trim(),
          password: authForm.password
        })
        if (error) throw error
        clearAuthForm()
      }
    } catch (error) {
      setAuthError(error.message || 'কাজটি সম্পন্ন করা যায়নি।')
    } finally {
      setAuthBusy(false)
    }
  }
  async function handleLogout() {
    const { error } = await supabase.auth.signOut()
    if (error) {
      notify(`Logout করা যায়নি: ${error.message}`)
    } else {
      clearAuthForm()
      setAuthMode('login')
      setAuthError('')
      setAuthMessage('')
      setActivePage('dashboard')
      notify('তুমি Logout করেছ।')
    }
  }
  // TRANSACTION ADD
  function openAddTransaction() {
    setEditingTransactionId(null)
    setForm({
      title: '',
      type: 'expense',
      category: 'খাবার',
      amount: '',
      date: today,
      walletId: wallets[0]?.id || ''
    })
    setShowTransaction(true)
  }
  // TRANSACTION EDIT
  function openEditTransaction(t) {
    setEditingTransactionId(t.id)
    setForm({
      title: t.title,
      type: t.type,
      category: t.category,
      amount: String(t.amount),
      date: t.date,
      walletId: t.walletId || ''
    })
    setShowTransaction(true)
  }
  // TRANSACTION SAVE
  async function addTransaction(e) {
    e.preventDefault()
    const amount = Number(form.amount)
    if (!isValidText(form.title, 100)) {
      notify('লেনদেনের নাম ১ থেকে ১০০ অক্ষরের মধ্যে লিখো।')
      return
    }
    if (!isValidAmount(form.amount)) {
      notify('পরিমাণ ১ থেকে ১,০০০,০০০,০০০ টাকার মধ্যে হতে হবে।')
      return
    }
    if (!['income', 'expense'].includes(form.type)) {
      notify('লেনদেনের ধরন সঠিক নয়।')
      return
    }
    if (!categories[form.type]?.includes(form.category)) {
      notify('নির্বাচিত ক্যাটাগরি সঠিক নয়।')
      return
    }
    if (!isValidDate(form.date)) {
      notify('সঠিক তারিখ নির্বাচন করো।')
      return
    }
    if (editingTransactionId) {
      const { data, error } = await supabase
        .from('transactions')
        .update({
          title: form.title.trim(),
          type: form.type,
          category: form.category,
          amount,
          transaction_date: form.date,
          wallet_id: form.walletId || null
        })
        .eq('id', editingTransactionId)
        .eq('user_id', session.user.id)
        .select()
        .single()
      if (error) {
        notify(`লেনদেন পরিবর্তন হয়নি: ${error.message}`)
        return
      }
      setTransactions(prev => prev.map(t =>
        t.id === editingTransactionId
          ? {
              id: data.id,
              title: data.title,
              type: data.type,
              category: data.category,
              amount: Number(data.amount),
              date: data.transaction_date,
              walletId: data.wallet_id || ''
            }
          : t
      ))
      notify('লেনদেন সফলভাবে পরিবর্তন হয়েছে!')
    } else {
      const { data, error } = await supabase
        .from('transactions')
        .insert({
          user_id: session.user.id,
          title: form.title.trim(),
          type: form.type,
          category: form.category,
          amount,
          transaction_date: form.date,
          wallet_id: form.walletId || null
        })
        .select()
        .single()
      if (error) {
        notify(`লেনদেন সংরক্ষণ হয়নি: ${error.message}`)
        return
      }
      setTransactions(prev => [{
        id: data.id,
        title: data.title,
        type: data.type,
        category: data.category,
        amount: Number(data.amount),
        date: data.transaction_date,
        walletId: data.wallet_id || ''
      }, ...prev])
      notify('লেনদেন Cloud-এ সংরক্ষণ হয়েছে!')
    }
    setForm({
      title: '',
      type: 'expense',
      category: 'খাবার',
      amount: '',
      date: today,
      walletId: wallets[0]?.id || ''
    })
    setEditingTransactionId(null)
    setShowTransaction(false)
  }
  // TRANSACTION DELETE
  async function deleteTransaction(id) {
    if (!window.confirm('এই লেনদেনটি মুছে ফেলতে চাও?')) return
    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', session.user.id)
    if (error) {
      notify(`মুছে ফেলা যায়নি: ${error.message}`)
      return
    }
    setTransactions(prev => prev.filter(t => t.id !== id))
    notify('লেনদেন মুছে ফেলা হয়েছে।')
  }
  // WALLET MANAGEMENT
  function openAddWallet() {
    setEditingWalletId(null)
    setWalletForm({ name: '', wallet_type: 'cash', opening_balance: '0' })
    setShowWallet(true)
  }
  function openEditWallet(wallet) {
    setEditingWalletId(wallet.id)
    setWalletForm({
      name: wallet.name,
      wallet_type: wallet.wallet_type,
      opening_balance: String(wallet.opening_balance)
    })
    setShowWallet(true)
  }
  async function saveWallet(e) {
    e.preventDefault()
    const openingBalance = Number(walletForm.opening_balance)
    if (!isValidText(walletForm.name, 60)) {
      notify('ওয়ালেটের নাম ১ থেকে ৬০ অক্ষরের মধ্যে লিখো।')
      return
    }
    if (!Number.isFinite(openingBalance) || openingBalance < 0 || openingBalance > MAX_AMOUNT) {
      notify('শুরুর ব্যালেন্স ০ থেকে ১,০০০,০০০,০০০ টাকার মধ্যে হতে হবে।')
      return
    }
    if (!Object.prototype.hasOwnProperty.call(walletTypeLabels, walletForm.wallet_type)) {
      notify('ওয়ালেটের ধরন সঠিক নয়।')
      return
    }
    const payload = {
      name: walletForm.name.trim(),
      wallet_type: walletForm.wallet_type,
      opening_balance: openingBalance
    }
    const result = editingWalletId
      ? await supabase.from('wallets').update(payload).eq('id', editingWalletId).eq('user_id', session.user.id).select().single()
      : await supabase.from('wallets').insert({ ...payload, user_id: session.user.id }).select().single()
    if (result.error) {
      notify(`ওয়ালেট সংরক্ষণ হয়নি: ${result.error.message}`)
      return
    }
    const savedWallet = {
      id: result.data.id,
      name: result.data.name,
      wallet_type: result.data.wallet_type,
      opening_balance: Number(result.data.opening_balance || 0)
    }
    setWallets(current => editingWalletId
      ? current.map(wallet => wallet.id === savedWallet.id ? savedWallet : wallet)
      : [...current, savedWallet])
    setShowWallet(false)
    setEditingWalletId(null)
    setWalletForm({ name: '', wallet_type: 'cash', opening_balance: '0' })
    notify(editingWalletId ? 'ওয়ালেট পরিবর্তন হয়েছে।' : 'নতুন ওয়ালেট যোগ হয়েছে।')
  }
  async function deleteWallet(id) {
    const wallet = wallets.find(item => item.id === id)
    if (!wallet) return
    if (!window.confirm(`“${wallet.name}” ওয়ালেটটি মুছে ফেলতে চাও? এর লেনদেনগুলো থাকবে, তবে কোনো ওয়ালেটের সাথে যুক্ত থাকবে না।`)) return
    const { error } = await supabase.from('wallets').delete().eq('id', id).eq('user_id', session.user.id)
    if (error) {
      notify(`ওয়ালেট মুছে ফেলা যায়নি: ${error.message}`)
      return
    }
    setWallets(current => current.filter(item => item.id !== id))
    setTransactions(current => current.map(item => item.walletId === id ? { ...item, walletId: '' } : item))
    if (form.walletId === id) setForm(current => ({ ...current, walletId: '' }))
    notify('ওয়ালেট মুছে ফেলা হয়েছে।')
  }
  // BUDGET ADD
  function openAddBudget() {
    setEditingBudgetId(null)
    setBudgetForm({
      category: 'খাবার',
      amount: ''
    })
    setShowBudget(true)
  }
  // BUDGET EDIT
  function openEditBudget(budget) {
    setEditingBudgetId(budget.id)
    setBudgetForm({
      category: budget.category,
      amount: String(budget.amount)
    })
    setShowBudget(true)
  }
  // BUDGET SAVE
  async function addBudget(e) {
    e.preventDefault()
    const amount = Number(budgetForm.amount)
    if (!isValidAmount(budgetForm.amount)) {
      notify('বাজেটের পরিমাণ ১ থেকে ১,০০০,০০০,০০০ টাকার মধ্যে হতে হবে।')
      return
    }
    if (!categories.expense.includes(budgetForm.category)) {
      notify('সঠিক ব্যয়ের ক্যাটাগরি নির্বাচন করো।')
      return
    }
    // একই মাসে একই ক্যাটাগরির duplicate budget আটকানো
    const duplicate = budgets.find(b =>
      b.category === budgetForm.category &&
      b.id !== editingBudgetId
    )
    if (duplicate) {
      notify('এই ক্যাটাগরির বাজেট আগে থেকেই আছে। সেটি Edit করো।')
      return
    }
    if (editingBudgetId) {
      const { data, error } = await supabase
        .from('budgets')
        .update({
          category: budgetForm.category,
          amount
        })
        .eq('id', editingBudgetId)
        .eq('user_id', session.user.id)
        .select()
        .single()
      if (error) {
        notify(`বাজেট পরিবর্তন হয়নি: ${error.message}`)
        return
      }
      setBudgets(prev => prev.map(b =>
        b.id === editingBudgetId
          ? {
              id: data.id,
              category: data.category,
              amount: Number(data.amount)
            }
          : b
      ))
      notify('বাজেট সফলভাবে পরিবর্তন হয়েছে!')
    } else {
      const { data, error } = await supabase
        .from('budgets')
        .upsert({
          user_id: session.user.id,
          category: budgetForm.category,
          amount,
          month: `${month}-01`
        }, {
          onConflict: 'user_id,category,month'
        })
        .select()
        .single()
      if (error) {
        notify(`বাজেট সংরক্ষণ হয়নি: ${error.message}`)
        return
      }
      setBudgets(prev => [
        ...prev.filter(b => b.category !== data.category),
        {
          id: data.id,
          category: data.category,
          amount: Number(data.amount)
        }
      ])
      notify('বাজেট Cloud-এ সংরক্ষণ হয়েছে!')
    }
    setShowBudget(false)
    setEditingBudgetId(null)
    setBudgetForm({
      category: 'খাবার',
      amount: ''
    })
  }
  // BUDGET DELETE
  async function deleteBudget(id) {
    if (!window.confirm('এই বাজেটটি মুছে ফেলতে চাও?')) return
    const { error } = await supabase
      .from('budgets')
      .delete()
      .eq('id', id)
      .eq('user_id', session.user.id)
    if (error) {
      notify(`বাজেট মুছে ফেলা যায়নি: ${error.message}`)
      return
    }
    setBudgets(prev => prev.filter(b => b.id !== id))
    notify('বাজেট মুছে ফেলা হয়েছে।')
  }
  // SAVINGS GOAL ADD AND EDIT
  async function addGoal(e) {
    e.preventDefault()
    if (!isValidText(goalForm.title, 100)) {
      notify('লক্ষ্যের নাম ১ থেকে ১০০ অক্ষরের মধ্যে লিখো।')
      return
    }
    if (!isValidAmount(goalForm.target)) {
      notify('লক্ষ্যের পরিমাণ ১ থেকে ১,০০০,০০০,০০০ টাকার মধ্যে হতে হবে।')
      return
    }
    if (editingGoalId && !goals.some(g => g.id === editingGoalId)) {
      notify('এই সঞ্চয়ের লক্ষ্যটি আর পাওয়া যাচ্ছে না।')
      return
    }
    if (editingGoalId) {
      const { data, error } = await supabase
        .from('savings_goals')
        .update({
          name: goalForm.title.trim(),
          target_amount: Number(goalForm.target)
        })
        .eq('id', editingGoalId)
        .eq('user_id', session.user.id)
        .select()
        .single()
      if (error) {
        notify(`লক্ষ্য পরিবর্তন হয়নি: ${error.message}`)
        return
      }
      setGoals(prev => prev.map(g =>
        g.id === editingGoalId
          ? {
              ...g,
              title: data.name,
              target: Number(data.target_amount)
            }
          : g
      ))
      notify('সঞ্চয়ের লক্ষ্য পরিবর্তন হয়েছে!')
    } else {
      const { data, error } = await supabase
        .from('savings_goals')
        .insert({
          user_id: session.user.id,
          name: goalForm.title.trim(),
          target_amount: Number(goalForm.target),
          current_amount: 0
        })
        .select()
        .single()
      if (error) {
        notify(`লক্ষ্য সংরক্ষণ হয়নি: ${error.message}`)
        return
      }
      setGoals(prev => [...prev, {
        id: data.id,
        title: data.name,
        target: Number(data.target_amount),
        saved: Number(data.current_amount)
      }])
      notify('সঞ্চয়ের লক্ষ্য Cloud-এ সংরক্ষণ হয়েছে!')
    }
    setShowGoal(false)
    setEditingGoalId(null)
    setGoalForm({
      title: '',
      target: ''
    })
  }
  function openAddGoal() {
    setEditingGoalId(null)
    setGoalForm({ title: '', target: '' })
    setShowGoal(true)
  }
  function openEditGoal(goal) {
    setEditingGoalId(goal.id)
    setGoalForm({
      title: goal.title,
      target: String(goal.target)
    })
    setShowGoal(true)
  }
  // SAVINGS GOAL DELETE
  async function deleteGoal(id) {
    const goal = goals.find(g => g.id === id)
    if (!goal) return
    if (!window.confirm(`“${goal.title}” সঞ্চয়ের লক্ষ্যটি মুছে ফেলতে চাও?`)) {
      return
    }
    const { error } = await supabase
      .from('savings_goals')
      .delete()
      .eq('id', id)
      .eq('user_id', session.user.id)
    if (error) {
      notify(`লক্ষ্য মুছে ফেলা যায়নি: ${error.message}`)
      return
    }
    setGoals(prev => prev.filter(g => g.id !== id))
    notify('সঞ্চয়ের লক্ষ্য মুছে ফেলা হয়েছে।')
  }
  // ADD SAVINGS
  async function addSavings(id) {
    const enteredAmount = window.prompt('কত টাকা জমা দিতে চাও?')
    if (enteredAmount === null) return
    if (!isValidAmount(enteredAmount)) {
      notify('জমার পরিমাণ ১ থেকে ১,০০০,০০০,০০০ টাকার মধ্যে হতে হবে।')
      return
    }
    const amount = Number(enteredAmount)
    const goal = goals.find(g => g.id === id)
    if (!goal) {
      notify('সঞ্চয়ের লক্ষ্যটি খুঁজে পাওয়া যায়নি।')
      return
    }
    const nextAmount = Number(goal.saved) + amount
    if (!Number.isFinite(nextAmount) || nextAmount > MAX_AMOUNT) {
      notify('সঞ্চয়ের মোট পরিমাণ নির্ধারিত সীমা অতিক্রম করছে।')
      return
    }
    const { data, error } = await supabase
      .from('savings_goals')
      .update({ current_amount: nextAmount })
      .eq('id', id)
      .eq('user_id', session.user.id)
      .select()
      .single()
    if (error) {
      notify(`সঞ্চয় আপডেট হয়নি: ${error.message}`)
      return
    }
    setGoals(prev => prev.map(g =>
      g.id === id
        ? { ...g, saved: Number(data.current_amount) }
        : g
    ))
    notify('সঞ্চয়ের টাকা Cloud-এ সংরক্ষণ হয়েছে!')
  }
  // RECURRING TRANSACTIONS
  function openAddRecurring() {
    setEditingRecurringId(null)
    setRecurringForm({ title: '', type: 'expense', category: 'বিল', amount: '', frequency: 'monthly', next_due_date: today })
    setShowRecurring(true)
  }
  function openEditRecurring(item) {
    setEditingRecurringId(item.id)
    setRecurringForm({ title: item.title, type: item.type, category: item.category, amount: String(item.amount), frequency: item.frequency, next_due_date: item.next_due_date })
    setShowRecurring(true)
  }
  async function saveRecurring(e) {
    e.preventDefault()
    const amount = Number(recurringForm.amount)
    if (!isValidText(recurringForm.title) || !isValidAmount(amount) || !isValidDate(recurringForm.next_due_date)) {
      notify('তথ্যগুলো সঠিকভাবে পূরণ করো।')
      return
    }
    if (!['income', 'expense'].includes(recurringForm.type) || !categories[recurringForm.type]?.includes(recurringForm.category) || !['weekly', 'monthly', 'yearly'].includes(recurringForm.frequency)) {
      notify('লেনদেনের ধরন বা ক্যাটাগরি সঠিক নয়।')
      return
    }
    const payload = { title: recurringForm.title.trim(), amount, type: recurringForm.type, category: recurringForm.category, frequency: recurringForm.frequency, next_due_date: recurringForm.next_due_date }
    let result
    if (editingRecurringId) {
      result = await supabase.from('recurring_transactions').update(payload).eq('id', editingRecurringId).eq('user_id', session.user.id).select().single()
    } else {
      result = await supabase.from('recurring_transactions').insert({ ...payload, user_id: session.user.id }).select().single()
    }
    if (result.error) {
      notify(`নিয়মিত লেনদেন সংরক্ষণ হয়নি: ${result.error.message}`)
      return
    }
    const saved = { id: result.data.id, title: result.data.title, amount: Number(result.data.amount), type: result.data.type, category: result.data.category, frequency: result.data.frequency, next_due_date: result.data.next_due_date, is_active: result.data.is_active }
    setRecurringTransactions(current => editingRecurringId ? current.map(item => item.id === saved.id ? saved : item) : [...current, saved].sort((a,b) => a.next_due_date.localeCompare(b.next_due_date)))
    setShowRecurring(false)
    setEditingRecurringId(null)
    notify(editingRecurringId ? 'নিয়মিত লেনদেন পরিবর্তন হয়েছে।' : 'নিয়মিত লেনদেন যোগ হয়েছে।')
  }
  function nextRecurringDate(dateString, frequency) {
    const [year, monthValue, day] = dateString.split('-').map(Number)
    const date = new Date(Date.UTC(year, monthValue - 1, day))
    if (frequency === 'weekly') date.setUTCDate(date.getUTCDate() + 7)
    if (frequency === 'monthly') {
      const targetMonth = date.getUTCMonth() + 1
      const lastDay = new Date(Date.UTC(date.getUTCFullYear(), targetMonth + 1, 0)).getUTCDate()
      date.setUTCDate(1)
      date.setUTCMonth(targetMonth)
      date.setUTCDate(Math.min(day, lastDay))
    }
    if (frequency === 'yearly') {
      const targetYear = date.getUTCFullYear() + 1
      const lastDay = new Date(Date.UTC(targetYear, date.getUTCMonth() + 1, 0)).getUTCDate()
      date.setUTCFullYear(targetYear)
      date.setUTCDate(Math.min(day, lastDay))
    }
    return date.toISOString().slice(0, 10)
  }
  async function recordRecurring(item) {
    if (recurringBusyId) return
    setRecurringBusyId(item.id)
    const { data, error } = await supabase.from('transactions').insert({ user_id: session.user.id, title: item.title, type: item.type, category: item.category, amount: item.amount, transaction_date: item.next_due_date }).select().single()
    if (error) {
      notify(`লেনদেন যোগ হয়নি: ${error.message}`)
      setRecurringBusyId(null)
      return
    }
    const nextDate = nextRecurringDate(item.next_due_date, item.frequency)
    const { error: updateError } = await supabase.from('recurring_transactions').update({ next_due_date: nextDate }).eq('id', item.id).eq('user_id', session.user.id)
    if (updateError) {
      notify(`লেনদেন যোগ হয়েছে, কিন্তু পরবর্তী তারিখ আপডেট হয়নি: ${updateError.message}`)
      setTransactions(current => [{ id: data.id, title: data.title, type: data.type, category: data.category, amount: Number(data.amount), date: data.transaction_date }, ...current])
      setRecurringBusyId(null)
      return
    }
    setTransactions(current => [{ id: data.id, title: data.title, type: data.type, category: data.category, amount: Number(data.amount), date: data.transaction_date }, ...current])
    setRecurringTransactions(current => current.map(entry => entry.id === item.id ? { ...entry, next_due_date: nextDate } : entry))
    notify('লেনদেন যোগ হয়েছে এবং পরবর্তী তারিখ আপডেট হয়েছে।')
    setRecurringBusyId(null)
  }
  async function toggleRecurring(item) {
    const { error } = await supabase.from('recurring_transactions').update({ is_active: !item.is_active }).eq('id', item.id).eq('user_id', session.user.id)
    if (error) { notify(`পরিবর্তন করা যায়নি: ${error.message}`); return }
    setRecurringTransactions(current => current.map(entry => entry.id === item.id ? { ...entry, is_active: !entry.is_active } : entry))
  }
  async function deleteRecurring(id) {
    if (!window.confirm('এই নিয়মিত লেনদেনটি মুছে ফেলতে চাও?')) return
    const { error } = await supabase.from('recurring_transactions').delete().eq('id', id).eq('user_id', session.user.id)
    if (error) { notify(`মুছে ফেলা যায়নি: ${error.message}`); return }
    setRecurringTransactions(current => current.filter(item => item.id !== id))
    notify('নিয়মিত লেনদেন মুছে ফেলা হয়েছে।')
  }
  const dueRecurringTransactions = recurringTransactions.filter(item => item.is_active && item.next_due_date <= today)
  // FINANCIAL CALENDAR DATA
  const calendarStart = `${calendarMonth}-01`
  const [calendarYearNumber, calendarMonthNumber] = calendarMonth.split('-').map(Number)
  const calendarDaysCount = new Date(Date.UTC(calendarYearNumber, calendarMonthNumber, 0)).getUTCDate()
  const calendarFirstWeekday = new Date(Date.UTC(calendarYearNumber, calendarMonthNumber - 1, 1)).getUTCDay()
  const calendarEnd = `${calendarMonth}-${String(calendarDaysCount).padStart(2, '0')}`
  const calendarRecurringEvents = recurringTransactions
    .filter(item => item.is_active)
    .flatMap(item => {
      const events = []
      let dueDate = item.next_due_date
      let guard = 0
      while (dueDate < calendarStart && guard < 600) {
        const nextDate = nextRecurringDate(dueDate, item.frequency)
        if (nextDate <= dueDate) break
        dueDate = nextDate
        guard += 1
      }
      while (dueDate <= calendarEnd && guard < 800) {
        if (dueDate >= calendarStart) events.push({ ...item, date: dueDate, isRecurring: true })
        const nextDate = nextRecurringDate(dueDate, item.frequency)
        if (nextDate <= dueDate) break
        dueDate = nextDate
        guard += 1
      }
      return events
    })
  const calendarEventsByDate = new Map()
  transactions.forEach(item => {
    if (item.date >= calendarStart && item.date <= calendarEnd) {
      const existing = calendarEventsByDate.get(item.date) || []
      existing.push({ ...item, isRecurring: false })
      calendarEventsByDate.set(item.date, existing)
    }
  })
  calendarRecurringEvents.forEach(item => {
    const existing = calendarEventsByDate.get(item.date) || []
    existing.push(item)
    calendarEventsByDate.set(item.date, existing)
  })
  const selectedCalendarEvents = calendarEventsByDate.get(selectedCalendarDate) || []
  const calendarMonthLabel = new Date(Date.UTC(calendarYearNumber, calendarMonthNumber - 1, 1))
    .toLocaleDateString('bn-BD', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  function shiftCalendarMonth(amount) {
    const next = new Date(Date.UTC(calendarYearNumber, calendarMonthNumber - 1 + amount, 1))
    const nextMonth = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`
    setCalendarMonth(nextMonth)
    setSelectedCalendarDate(`${nextMonth}-01`)
  }
  // PDF REPORT EXPORT (uses the browser's print dialog so Bengali text renders correctly)
  function exportReportPDF() {
    const printWindow = window.open('', '_blank', 'width=1000,height=750')
    if (!printWindow) {
      notify('PDF তৈরি করতে নতুন উইন্ডো খুলতে হবে। Browser popup allow করো।')
      return
    }
    const totalIncome = reportIncomeTransactions
      .reduce((sum, t) => sum + Number(t.amount), 0)
    const totalExpense = reportExpenseTransactions
      .reduce((sum, t) => sum + Number(t.amount), 0)
    const totalReceivable = loanBalancesByPerson.reduce((sum, item) => sum + item.receivable, 0)
    const totalPayable = loanBalancesByPerson.reduce((sum, item) => sum + item.payable, 0)
    const escapeHTML = value => String(value ?? '').replace(/[&<>\"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;'
    }[char]))
    const transactionRows = transactions.length
      ? transactions.map((t, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(t.title)}</td>
            <td>${['ধার নেওয়া','ধার ফেরত পাওয়া'].includes(t.category) ? 'ধার-সম্পর্কিত' : ['ধার দেওয়া','ধার ফেরত দেওয়া'].includes(t.category) ? 'ধার-সম্পর্কিত' : t.type === 'income' ? 'আয়' : 'ব্যয়'}</td>
            <td>${escapeHTML(t.category)}</td>
            <td class="amount">${escapeHTML(money(t.amount))}</td>
            <td>${escapeHTML(t.date)}</td>
          </tr>`).join('')
      : '<tr><td colspan="6" class="empty">কোনো লেনদেন পাওয়া যায়নি।</td></tr>'
    printWindow.document.write(`<!doctype html>
      <html lang="bn">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>PocketAI Financial Report</title>
        <style>
          @page { size: A4; margin: 16mm; }
          * { box-sizing: border-box; }
          body { font-family: "Noto Sans Bengali", "Nirmala UI", "Vrinda", sans-serif; color: #172b3a; margin: 0; }
          h1 { margin: 0 0 5px; color: #0f4c81; font-size: 25px; }
          .subtitle { color: #64748b; margin: 0 0 22px; font-size: 12px; }
          .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
          .summary-card { border: 1px solid #dbe4ec; border-radius: 8px; padding: 12px; }
          .summary-card span { display: block; color: #64748b; font-size: 11px; margin-bottom: 7px; }
          .summary-card strong { font-size: 16px; }
          h2 { font-size: 16px; margin: 0 0 10px; }
          table { width: 100%; border-collapse: collapse; font-size: 10px; }
          th, td { border: 1px solid #dbe4ec; padding: 8px 6px; text-align: left; }
          th { background: #f1f5f9; font-weight: 700; }
          td.amount { text-align: right; white-space: nowrap; }
          td.empty { text-align: center; padding: 18px; color: #64748b; }
          .report-note { margin: -10px 0 22px; padding: 10px 12px; border-left: 3px solid #0f4c81; background: #f1f5f9; color: #475569; font-size: 10px; line-height: 1.7; }
          .loan-summary { margin-bottom: 22px; }
          .footer { margin-top: 18px; color: #94a3b8; font-size: 10px; text-align: center; }
          @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <h1>📊 PocketAI — আর্থিক রিপোর্ট</h1>
        <p class="subtitle">রিপোর্ট তৈরির তারিখ: ${escapeHTML(getLocalDateString())}</p>
        <div class="summary">
          <div class="summary-card"><span>বর্তমান ওয়ালেট ব্যালেন্স</span><strong>${escapeHTML(money(balance))}</strong></div>
          <div class="summary-card"><span>মোট আয়</span><strong>${escapeHTML(money(totalIncome))}</strong></div>
          <div class="summary-card"><span>মোট ব্যয়</span><strong>${escapeHTML(money(totalExpense))}</strong></div>
        </div>
        <p class="report-note">ব্যালেন্সে শুরুর ব্যালেন্সসহ সব নগদ লেনদেন (ধার নেওয়া/দেওয়া ও ফেরতসহ) অন্তর্ভুক্ত। আয় ও ব্যয়ের সারাংশে ধারকে আয় বা ব্যয় হিসেবে ধরা হয়নি। তাই ব্যালেন্সকে শুধু মোট আয় − মোট ব্যয় দিয়ে হিসাব করা হয় না।</p>
        <h2>ধার-পাওনার সারাংশ</h2>
        <table class="loan-summary">
          <thead><tr><th>বিবরণ</th><th>পরিমাণ</th></tr></thead>
          <tbody>
            <tr><td>তোমার কাছে পাওনা (ধার দিয়েছ)</td><td class="amount">${escapeHTML(money(totalReceivable))}</td></tr>
            <tr><td>তোমার দেনা (ধার নিয়েছ)</td><td class="amount">${escapeHTML(money(totalPayable))}</td></tr>
          </tbody>
        </table>
        <h2 style="margin-top:22px">সকল লেনদেন</h2>
        <table>
          <thead><tr><th>#</th><th>শিরোনাম</th><th>ধরন</th><th>ক্যাটাগরি</th><th>পরিমাণ</th><th>তারিখ</th></tr></thead>
          <tbody>${transactionRows}</tbody>
        </table>
        <p class="footer">PocketAI · ব্যক্তিগত আর্থিক ব্যবস্থাপনা</p>
        <script>window.onload = () => setTimeout(() => window.print(), 300);</script>
      </body>
      </html>`)
    printWindow.document.close()
  }
  // CATEGORY ICON
  function categoryIcon(category) {
    if (category === 'খাবার') return <Utensils />
    if (category === 'যাতায়াত') return <Bus />
    if (category === 'কেনাকাটা') return <ShoppingBag />
    if (category === 'বেতন') return <Briefcase />
    return <Wallet />
  }
  const pageNames = {
    dashboard: 'ড্যাশবোর্ড',
    transactions: 'লেনদেন',
    wallets: 'ওয়ালেট ব্যবস্থাপনা',
    budgets: 'মাসিক বাজেট',
    savings: 'সঞ্চয়ের লক্ষ্য',
    reports: 'আর্থিক রিপোর্ট',
    settings: 'সেটিংস',
    recurring: 'নিয়মিত লেনদেন',
    calendar: 'আর্থিক ক্যালেন্ডার',
    assistant: 'AI আর্থিক সহকারী'
  }
  const navigation = [
    { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
    { id: 'transactions', label: 'লেনদেন', icon: ArrowLeftRight },
    { id: 'wallets', label: 'ওয়ালেট', icon: Wallet },
    { id: 'budgets', label: 'মাসিক বাজেট', icon: Wallet },
    { id: 'savings', label: 'সঞ্চয়', icon: Target },
    { id: 'recurring', label: 'নিয়মিত লেনদেন', icon: CalendarDays },
    { id: 'calendar', label: 'আর্থিক ক্যালেন্ডার', icon: CalendarDays },
    { id: 'assistant', label: 'AI সহকারী', icon: Bot },
    { id: 'reports', label: 'রিপোর্ট', icon: ChartNoAxesCombined },
    { id: 'settings', label: 'সেটিংস', icon: Settings }
  ]
  function changePage(id) {
    setActivePage(id)
    setMobileMenu(false)
  }
  // TRANSACTION LIST WITH EDIT AND DELETE
  function transactionList(items) {
    if (!items.length) {
      return <div className="empty">এখনো কোনো লেনদেন নেই।</div>
    }
    return items.map(t => (
      <div className="transaction-row" key={t.id}>
        <div className="transaction-icon">
          {categoryIcon(t.category)}
        </div>
        <div className="transaction-info">
          <strong>{t.title}</strong>
          <span>{t.category} · {t.date}{t.walletId ? ` · ${wallets.find(w => w.id === t.walletId)?.name || 'ওয়ালেট'}` : ''}</span>
        </div>
        <strong className={t.type === 'income' ? 'positive' : 'negative'}>
          {t.type === 'income' ? '+' : '−'}{money(t.amount)}
        </strong>
        <button
          className="icon-button"
          title="পরিবর্তন করুন"
          aria-label="লেনদেন পরিবর্তন"
          onClick={() => openEditTransaction(t)}
        >
          <Pencil size={17} />
        </button>
        <button
          className="icon-button delete-button"
          title="মুছে ফেলুন"
          aria-label="লেনদেন মুছে ফেলুন"
          onClick={() => deleteTransaction(t.id)}
        >
          <Trash2 size={17} />
        </button>
      </div>
    ))
  }
  // FINANCIAL ADVISOR
  function advisorMessage() {
    if (!income && !expense) {
      return 'লেনদেন যোগ করলে আমি তোমার খরচ বিশ্লেষণ করতে পারব।'
    }
    if (expense > income) {
      return 'সতর্কতা: এই মাসে তোমার ব্যয় আয়ের চেয়ে বেশি। খরচ কমানোর চেষ্টা করো।'
    }
    if (income && expense / income > 0.7) {
      return 'তোমার আয়ের ৭০%-এর বেশি খরচ হয়েছে। অপ্রয়োজনীয় খরচ কমিয়ে সঞ্চয় বাড়াও।'
    }
    return 'চমৎকার! তোমার আয়ের তুলনায় ব্যয় নিয়ন্ত্রণে আছে। নিয়মিত সঞ্চয় চালিয়ে যাও।'
  }
  const monthlyTransactions = useMemo(
    () => transactions.filter(t => t.date.startsWith(month)),
    [transactions, month]
  )
  const nonIncomeCategories = ['ধার নেওয়া', 'ধার ফেরত পাওয়া']
  const nonExpenseCategories = ['ধার দেওয়া', 'ধার ফেরত দেওয়া']
  const reportIncomeTransactions = transactions.filter(t => t.type === 'income' && !nonIncomeCategories.includes(t.category))
  const reportExpenseTransactions = transactions.filter(t => t.type === 'expense' && !nonExpenseCategories.includes(t.category))
  const monthlyIncomeTransactions = monthlyTransactions.filter(t => t.type === 'income' && !nonIncomeCategories.includes(t.category))
  const monthlyExpenseTransactions = monthlyTransactions.filter(t => t.type === 'expense' && !nonExpenseCategories.includes(t.category))
  const loanBalancesByPerson = Object.values(transactions.reduce((acc, t) => {
    if (!['ধার দেওয়া', 'ধার নেওয়া', 'ধার ফেরত পাওয়া', 'ধার ফেরত দেওয়া'].includes(t.category)) return acc
    const person = (t.title || 'নাম দেওয়া হয়নি').trim().toLocaleLowerCase('bn-BD')
    if (!acc[person]) acc[person] = { person: t.title.trim() || 'নাম দেওয়া হয়নি', lent: 0, returnedToYou: 0, borrowed: 0, repaidByYou: 0 }
    if (t.category === 'ধার দেওয়া') acc[person].lent += Number(t.amount)
    if (t.category === 'ধার ফেরত পাওয়া') acc[person].returnedToYou += Number(t.amount)
    if (t.category === 'ধার নেওয়া') acc[person].borrowed += Number(t.amount)
    if (t.category === 'ধার ফেরত দেওয়া') acc[person].repaidByYou += Number(t.amount)
    return acc
  }, {})).map(item => ({ ...item, receivable: Math.max(0, item.lent - item.returnedToYou), payable: Math.max(0, item.borrowed - item.repaidByYou) })).filter(item => item.receivable > 0 || item.payable > 0)
  const receivableBalance = loanBalancesByPerson.reduce((sum, item) => sum + item.receivable, 0)
  const payableBalance = loanBalancesByPerson.reduce((sum, item) => sum + item.payable, 0)
  const income = monthlyIncomeTransactions
    .reduce((sum, t) => sum + Number(t.amount), 0)
  const expense = monthlyExpenseTransactions
    .reduce((sum, t) => sum + Number(t.amount), 0)
  // BUDGET ALERTS: category-wise spending for the selected month
  const budgetAlerts = budgets.map(budget => {
    const spent = monthlyTransactions
      .filter(t =>
        t.type === 'expense' &&
        !nonExpenseCategories.includes(t.category) &&
        t.category === budget.category
      )
      .reduce((sum, t) => sum + Number(t.amount), 0)
    const percent = budget.amount > 0
      ? (spent / budget.amount) * 100
      : 0
    return {
      ...budget,
      spent,
      percent,
      remaining: budget.amount - spent,
      status: percent >= 100
        ? 'over'
        : percent >= 80
          ? 'warning'
          : 'normal'
    }
  }).filter(item => item.status !== 'normal')
  const notifications = budgetAlerts.map(alert => ({
    ...alert,
    notificationId: `${month}-${alert.id}-${alert.status}`
  }))
  const unreadNotificationCount = notifications.filter(
    item => !readNotifications.includes(item.notificationId)
  ).length
  function markAllNotificationsRead() {
    setReadNotifications(current => [
      ...new Set([
        ...current,
        ...notifications.map(item => item.notificationId)
      ])
    ])
  }
  function openBudgetNotification(notificationId) {
    setReadNotifications(current =>
      current.includes(notificationId)
        ? current
        : [...current, notificationId]
    )
    setNotificationOpen(false)
    changePage('budgets')
  }
  const balance = wallets.reduce((sum, wallet) => sum + Number(wallet.opening_balance || 0), 0) +
    transactions.reduce((sum, t) => sum + (
      t.type === 'income' ? Number(t.amount) : -Number(t.amount)
    ), 0)
  const walletBalance = wallet => {
    const walletId = String(wallet.id)
    return Number(wallet.opening_balance || 0) +
      transactions.filter(t => String(t.walletId || '') === walletId).reduce((sum, t) =>
        sum + (t.type === 'income' ? Number(t.amount) : -Number(t.amount)), 0) +
      walletTransfers.filter(t => String(t.toWalletId || '') === walletId).reduce((sum, t) => sum + Number(t.amount), 0) -
      walletTransfers.filter(t => String(t.fromWalletId || '') === walletId).reduce((sum, t) => sum + Number(t.amount), 0)
  }
  function openTransfer() {
    if (wallets.length < 2) { notify('ট্রান্সফারের জন্য কমপক্ষে দুটি ওয়ালেট তৈরি করো।'); return }
    const firstWalletId = String(wallets[0].id)
    const secondWalletId = String(wallets.find(wallet => String(wallet.id) !== firstWalletId)?.id || '')
    setEditingTransferId(null)
    setTransferForm({ fromWalletId: firstWalletId, toWalletId: secondWalletId, amount: '', date: today, note: '' })
    setShowTransfer(true)
  }
  function openEditTransfer(item) {
    setEditingTransferId(item.id)
    setTransferForm({ fromWalletId: String(item.fromWalletId || ''), toWalletId: String(item.toWalletId || ''), amount: String(item.amount), date: item.date, note: item.note || '' })
    setShowTransfer(true)
  }
  async function saveTransfer(e) {
    e.preventDefault()
    const fromWalletId = String(transferForm.fromWalletId || '')
    const toWalletId = String(transferForm.toWalletId || '')
    const amount = Number(transferForm.amount)
    if (!fromWalletId || !toWalletId || fromWalletId === toWalletId) {
      notify('আলাদা দুটি ওয়ালেট নির্বাচন করো।'); return
    }
    const source = wallets.find(wallet => String(wallet.id) === fromWalletId)
    const destination = wallets.find(wallet => String(wallet.id) === toWalletId)
    if (!source || !destination) { notify('নির্বাচিত ওয়ালেট পাওয়া যায়নি। তালিকা থেকে আবার নির্বাচন করো।'); return }
    if (!isValidAmount(amount) || !isValidDate(transferForm.date)) { notify('টাকার পরিমাণ ও তারিখ সঠিকভাবে দাও।'); return }
    const oldTransfer = editingTransferId ? walletTransfers.find(item => item.id === editingTransferId) : null
    const oldSourceId = String(oldTransfer?.fromWalletId || '')
    const oldDestinationId = String(oldTransfer?.toWalletId || '')
    const availableBalance = walletBalance(source) + (oldSourceId === fromWalletId ? Number(oldTransfer.amount) : 0) - (oldDestinationId === fromWalletId ? Number(oldTransfer.amount) : 0)
    if (availableBalance < amount) { notify(`এই ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই। বর্তমান ব্যবহারযোগ্য ব্যালেন্স ${money(Math.max(0, availableBalance))}।`); return }
    if (transferForm.note && !isValidText(transferForm.note, 120)) { notify('নোট সর্বোচ্চ ১২০ অক্ষরের হতে পারে।'); return }
    const payload = { from_wallet_id: fromWalletId, to_wallet_id: toWalletId, amount, transfer_date: transferForm.date, note: transferForm.note.trim() || null }
    const result = editingTransferId
      ? await supabase.from('wallet_transfers').update(payload).eq('id', editingTransferId).eq('user_id', session.user.id).select().single()
      : await supabase.from('wallet_transfers').insert({ ...payload, user_id: session.user.id }).select().single()
    if (result.error) { notify(`ট্রান্সফার সংরক্ষণ হয়নি: ${result.error.message}`); return }
    const saved = { id: result.data.id, fromWalletId: String(result.data.from_wallet_id), toWalletId: String(result.data.to_wallet_id), amount: Number(result.data.amount), date: result.data.transfer_date, note: result.data.note || '' }
    setWalletTransfers(current => editingTransferId ? current.map(item => item.id === saved.id ? saved : item) : [saved, ...current])
    setShowTransfer(false)
    setEditingTransferId(null)
    notify(editingTransferId ? 'ট্রান্সফার পরিবর্তন হয়েছে।' : 'ওয়ালেট ট্রান্সফার সফল হয়েছে। এটি আয় বা ব্যয় হিসেবে গণনা হবে না।')
  }
  async function deleteTransfer(id) {
    if (!window.confirm('এই ট্রান্সফারটি মুছে ফেলতে চাও? দুই ওয়ালেটের ব্যালেন্স আগের অবস্থায় ফিরে যাবে।')) return
    const { error } = await supabase.from('wallet_transfers').delete().eq('id', id).eq('user_id', session.user.id)
    if (error) { notify(`ট্রান্সফার মুছে ফেলা যায়নি: ${error.message}`); return }
    setWalletTransfers(current => current.filter(item => item.id !== id))
    notify('ট্রান্সফার মুছে ফেলা হয়েছে।')
  }
  const walletTypeLabels = {
    cash: 'নগদ টাকা',
    bkash: 'বিকাশ',
    nagad: 'নগদ',
    rocket: 'রকেট',
    bank: 'ব্যাংক',
    other: 'অন্যান্য'
  }
  const filteredTransactions = transactions
    .filter(t => {
      const query = search.trim().toLowerCase()
      return !query ||
        t.title.toLowerCase().includes(query) ||
        t.category.toLowerCase().includes(query)
    })
    .filter(t => filter === 'all' || t.type === filter)
    .filter(t => categoryFilter === 'all' || t.category === categoryFilter)
    .filter(t => !dateFrom || t.date >= dateFrom)
    .filter(t => !dateTo || t.date <= dateTo)
    .sort((a, b) => b.date.localeCompare(a.date))
  const chartData = Array.from({ length: 6 }, (_, index) => {
    const d = new Date()
    d.setMonth(d.getMonth() - (5 - index))
    const key = d.toISOString().slice(0, 7)
    const items = transactions.filter(t =>
      t.date.startsWith(key)
    )
    return {
      month: d.toLocaleDateString('bn-BD', { month: 'short' }),
      আয়: items
        .filter(t => t.type === 'income' && !nonIncomeCategories.includes(t.category))
        .reduce((s, t) => s + Number(t.amount), 0),
      ব্যয়: items
        .filter(t => t.type === 'expense' && !nonExpenseCategories.includes(t.category))
        .reduce((s, t) => s + Number(t.amount), 0)
    }
  })
  // AUTH LOADING
  if (authLoading) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-brand">
            Pocket<span>AI</span>
          </div>
          <p>অ্যাকাউন্ট যাচাই করা হচ্ছে...</p>
        </div>
      </div>
    )
  }
  // LOGIN SCREEN
  if (!session) {
    return (
      <div className="auth-screen">
        <form
          key={authMode}
          className="auth-card"
          onSubmit={handleAuthSubmit}
          autoComplete="off"
        >
          <div className="auth-brand">
            Pocket<span>AI</span>
          </div>
          <h1>
            {authMode === 'login'
              ? 'আবার স্বাগতম!'
              : 'নতুন অ্যাকাউন্ট তৈরি করো'}
          </h1>
          <p className="auth-subtitle">
            তোমার ব্যক্তিগত অর্থ ব্যবস্থাপনা শুরু করো।
          </p>
          {authMode === 'signup' && (
            <>
              <label>তোমার নাম</label>
              <input
                autoComplete="off"
                name="pocketai-account-name"
                value={authForm.name}
                onChange={e => setAuthForm({
                  ...authForm,
                  name: e.target.value
                })}
                placeholder="পূর্ণ নাম"
                maxLength={100}
                required
              />
            </>
          )}
          <label>ইমেইল</label>
          <input
            type="email"
            autoComplete="off"
            name={`pocketai-${authMode}-email`}
            value={authForm.email}
            onChange={e => setAuthForm({
              ...authForm,
              email: e.target.value
            })}
            placeholder="name@example.com"
            required
          />
          <label>পাসওয়ার্ড</label>
          <input
            type="password"
            autoComplete="new-password"
            name={`pocketai-${authMode}-password`}
            value={authForm.password}
            onChange={e => setAuthForm({
              ...authForm,
              password: e.target.value
            })}
            placeholder="কমপক্ষে ৬ অক্ষর"
            minLength={6}
            required
          />
          {authError && (
            <div className="auth-error">{authError}</div>
          )}
          {authMessage && (
            <div className="auth-message">{authMessage}</div>
          )}
          <button
            className="primary-button auth-submit"
            type="submit"
            disabled={authBusy}
          >
            {authBusy
              ? 'অপেক্ষা করো...'
              : authMode === 'login'
                ? 'Login করো'
                : 'অ্যাকাউন্ট তৈরি করো'}
          </button>
          <p className="auth-switch">
            {authMode === 'login'
              ? 'নতুন এখানে? '
              : 'আগে থেকেই অ্যাকাউন্ট আছে? '}
            <button
              type="button"
              onClick={() => {
                clearAuthForm()
                setAuthMode(
                  authMode === 'login' ? 'signup' : 'login'
                )
                setAuthError('')
                setAuthMessage('')
              }}
            >
              {authMode === 'login'
                ? 'Register করো'
                : 'Login করো'}
            </button>
          </p>
        </form>
      </div>
    )
  }
  // MAIN APP
  return (
    <div className="app-shell">
      {mobileMenu && (
        <div
          className="mobile-overlay"
          onClick={() => setMobileMenu(false)}
        />
      )}
      {/* SIDEBAR */}
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-icon">
            <Wallet size={23} />
          </div>
          <span>
            Pocket<span>AI</span>
          </span>
          <button
            className="close-menu"
            onClick={() => setMobileMenu(false)}
          >
            <X />
          </button>
        </div>
        <div className="nav-label">মূল মেনু</div>
        <nav>
          {navigation.map(item => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                className={`nav-item ${
                  activePage === item.id ? 'nav-active' : ''
                }`}
                onClick={() => changePage(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <Sparkles size={21} />
            <strong>স্মার্ট অর্থ ব্যবস্থাপনা</strong>
            <p>প্রতিদিনের হিসাব রাখুন, ভবিষ্যৎ গড়ুন।</p>
          </div>
          <div className="sidebar-user">
            <div className="avatar">
              {(session.user.user_metadata?.full_name ||
                session.user.email ||
                'P').charAt(0).toUpperCase()}
            </div>
            <div className="sidebar-user-info">
              <strong>
                {session.user.user_metadata?.full_name ||
                  'আমার অ্যাকাউন্ট'}
              </strong>
              <span>{session.user.email}</span>
            </div>
            <button
              className="icon-button logout-button"
              title="Logout"
              onClick={handleLogout}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
      {/* MAIN AREA */}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-button"
              onClick={() => setMobileMenu(true)}
            >
              <Menu />
            </button>
            <div>
              <h1>{pageNames[activePage]}</h1>
              <p>আপনার অর্থ, আপনার নিয়ন্ত্রণ</p>
            </div>
          </div>
          <div className="topbar-right">
            {dataLoading && (
              <span className="cloud-loading">
                Cloud থেকে ডেটা আসছে...
              </span>
            )}
            <div className="date-chip">
              <CalendarDays size={16} />
              {new Date().toLocaleDateString('bn-BD')}
            </div>
            <div className="notification-wrapper">
              <button
                type="button"
                className={`notification ${notificationOpen ? 'notification-active' : ''}`}
                aria-label="নোটিফিকেশন"
                aria-expanded={notificationOpen}
                onClick={() => setNotificationOpen(open => !open)}
              >
                <Bell size={19} />
                {unreadNotificationCount > 0 && (
                  <span className="notification-badge">
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </button>
              {notificationOpen && (
                <>
                  <button
                    type="button"
                    className="notification-dismiss"
                    aria-label="নোটিফিকেশন বন্ধ করুন"
                    onClick={() => setNotificationOpen(false)}
                  />
                  <div className="notification-panel">
                    <div className="notification-panel-head">
                      <div>
                        <h3>নোটিফিকেশন</h3>
                        <p>
                          {unreadNotificationCount > 0
                            ? `${unreadNotificationCount}টি অপঠিত সতর্কতা`
                            : 'সব নোটিফিকেশন দেখা হয়েছে'}
                        </p>
                      </div>
                      {notifications.length > 0 && unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          className="notification-read-all"
                          onClick={markAllNotificationsRead}
                        >
                          সব Read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <div className="notification-empty">
                        <CheckCircle2 size={25} />
                        <strong>সবকিছু ঠিক আছে!</strong>
                        <span>এই মাসে কোনো বাজেট সতর্কতা নেই।</span>
                      </div>
                    ) : (
                      <div className="notification-list">
                        {notifications.map(item => {
                          const isRead = readNotifications.includes(item.notificationId)
                          return (
                            <button
                              type="button"
                              className={`notification-item ${
                                item.status === 'over'
                                  ? 'notification-item-over'
                                  : 'notification-item-warning'
                              } ${isRead ? 'notification-item-read' : ''}`}
                              key={item.notificationId}
                              onClick={() => openBudgetNotification(item.notificationId)}
                            >
                              <span className="notification-item-icon">
                                <AlertTriangle size={17} />
                              </span>
                              <span className="notification-item-copy">
                                <strong>
                                  {item.category} — {
                                    item.status === 'over'
                                      ? 'বাজেট অতিক্রম করেছে'
                                      : '৮০% বাজেট ব্যবহৃত'
                                  }
                                </strong>
                                <small>
                                  {money(item.spent)} / {money(item.amount)}
                                  {' · '}
                                  {Math.round(item.percent)}%
                                </small>
                              </span>
                              {!isRead && <i className="notification-unread-dot" />}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        {/* DASHBOARD */}
        {activePage === 'dashboard' && (
          <>
            <section className="welcome-banner">
              <div>
                <span className="welcome-label">
                  POCKETAI PERSONAL FINANCE
                </span>
                <h2>স্বাগতম! 👋</h2>
                <p>আজ থেকেই তোমার অর্থের সঠিক হিসাব রাখো।</p>
              </div>
              <div className="welcome-art">
                <PiggyBank size={100} strokeWidth={1.2} />
              </div>
            </section>
            <div className="section-heading">
              <div>
                <h2>আর্থিক সারসংক্ষেপ</h2>
                <p>এই মাসের হিসাব</p>
              </div>
              <input
                className="month-input"
                type="month"
                value={month}
                onChange={e => setMonth(e.target.value)}
              />
            </div>
            <section className="summary-grid">
              <div className="summary-card total-card">
                <div className="summary-top">
                  <span>মোট ব্যালেন্স</span>
                  <div className="summary-icon">
                    <Wallet />
                  </div>
                </div>
                <h2>{money(balance)}</h2>
                <small>সব লেনদেনের বর্তমান হিসাব</small>
              </div>
              <div className="summary-card income-card">
                <div className="summary-top">
                  <span>এই মাসের আয়</span>
                  <div className="summary-icon">
                    <TrendingUp />
                  </div>
                </div>
                <h2>{money(income)}</h2>
                <small>মোট আয়</small>
              </div>
              <div className="summary-card expense-card">
                <div className="summary-top">
                  <span>এই মাসের ব্যয়</span>
                  <div className="summary-icon">
                    <TrendingDown />
                  </div>
                </div>
                <h2>{money(expense)}</h2>
                <small>মোট খরচ</small>
              </div>
            </section>
            <section className="quick-actions">
              <button
                className="primary-button"
                onClick={openAddTransaction}
              >
                <Plus size={18} /> নতুন লেনদেন
              </button>
              <button
                className="secondary-button"
                onClick={() => {
                  setActivePage('budgets')
                  openAddBudget()
                }}
              >
                <Wallet size={18} /> বাজেট তৈরি
              </button>
              <button
                className="secondary-button"
                onClick={() => {
                  setActivePage('savings')
                  openAddGoal()
                }}
              >
                <Target size={18} /> সঞ্চয়ের লক্ষ্য
              </button>
            </section>
            <section className="dashboard-grid">
              <div className="panel chart-panel">
                <div className="panel-heading">
                  <div>
                    <h3>আয় ও ব্যয়ের প্রবণতা</h3>
                    <p>গত ৬ মাসের হিসাব</p>
                  </div>
                  <ChartNoAxesCombined />
                </div>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient
                          id="incomeGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#159b78"
                            stopOpacity={0.22}
                          />
                          <stop
                            offset="100%"
                            stopColor="#159b78"
                            stopOpacity={0}
                          />
                        </linearGradient>
                        <linearGradient
                          id="expenseGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#e77973"
                            stopOpacity={0.18}
                          />
                          <stop
                            offset="100%"
                            stopColor="#e77973"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#edf0f4"
                      />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis hide />
                      <Tooltip formatter={v => money(v)} />
                      <Area
                        type="monotone"
                        dataKey="আয়"
                        stroke="#159b78"
                        fill="url(#incomeGradient)"
                        strokeWidth={2.5}
                      />
                      <Area
                        type="monotone"
                        dataKey="ব্যয়"
                        stroke="#e77973"
                        fill="url(#expenseGradient)"
                        strokeWidth={2.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-legend">
                  <span><i className="legend-income" /> আয়</span>
                  <span><i className="legend-expense" /> ব্যয়</span>
                </div>
              </div>
              <div className="panel advisor-panel">
                <div className="advisor-title">
                  <div className="advisor-icon">
                    <Sparkles />
                  </div>
                  <div>
                    <h3>AI Money Advisor</h3>
                    <p>প্রাথমিক নিয়মভিত্তিক বিশ্লেষণ</p>
                  </div>
                </div>
                <div className="advisor-content">
                  <span className="advisor-tag">আজকের বিশ্লেষণ</span>
                  <p>{advisorMessage()}</p>
                </div>
                <div className="advisor-footer">
                  <button type="button" className="text-button" onClick={() => changePage('assistant')}>AI সহকারীর সঙ্গে কথা বলো →</button>
                </div>
              </div>
            </section>
            <section className="panel recent-panel">
              <div className="panel-heading">
                <div>
                  <h3>সাম্প্রতিক লেনদেন</h3>
                  <p>তোমার সর্বশেষ আর্থিক কার্যক্রম</p>
                </div>
                <button
                  className="text-button"
                  onClick={() => changePage('transactions')}
                >
                  সব দেখুন →
                </button>
              </div>
              {transactionList(
                [...transactions]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 5)
              )}
            </section>
          </>
        )}
        {/* WALLETS PAGE */}
        {activePage === 'wallets' && (
          <section className="panel page-panel">
            <div className="panel-heading">
              <div>
                <h3>আমার ওয়ালেটসমূহ</h3>
                <p>নগদ টাকা, মোবাইল ব্যাংকিং ও ব্যাংক অ্যাকাউন্টের হিসাব রাখো</p>
              </div>
              <div className="wallet-page-actions" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="secondary-button" onClick={openTransfer}>
                  <ArrowLeftRight size={18} /> টাকা ট্রান্সফার
                </button>
                <button className="primary-button" onClick={openAddWallet}>
                  <Plus size={18} /> নতুন ওয়ালেট
                </button>
              </div>
            </div>
            <div className="wallet-total-card">
              <span>সব ওয়ালেট মিলিয়ে মোট ব্যালেন্স</span>
              <strong>{money(balance)}</strong>
              <small>ওয়ালেটের শুরুর ব্যালেন্স ও রেকর্ড করা সব লেনদেনসহ</small>
            </div>
            {wallets.length === 0 ? (
              <div className="empty wallet-empty">
                এখনো কোনো ওয়ালেট যোগ করা হয়নি। বিকাশ, নগদ, রকেট, ব্যাংক বা হাতে থাকা নগদ টাকার জন্য ওয়ালেট তৈরি করো।
              </div>
            ) : (
              <div className="wallet-grid">
                {wallets.map(wallet => (
                  <article className="wallet-card" key={wallet.id}>
                    <div className="wallet-card-top">
                      <div className="wallet-card-icon"><Wallet size={22} /></div>
                      <div className="wallet-card-actions">
                        <button className="icon-button" title="ওয়ালেট পরিবর্তন" onClick={() => openEditWallet(wallet)}><Pencil size={16} /></button>
                        <button className="icon-button delete-button" title="ওয়ালেট মুছুন" onClick={() => deleteWallet(wallet.id)}><Trash2 size={16} /></button>
                      </div>
                    </div>
                    <span className="wallet-type-label">{walletTypeLabels[wallet.wallet_type] || 'অন্যান্য'}</span>
                    <h3>{wallet.name}</h3>
                    <strong className="wallet-balance">{money(walletBalance(wallet))}</strong>
                    <small>শুরুর ব্যালেন্স: {money(wallet.opening_balance)}</small>
                  </article>
                ))}
              </div>
            )}
            {walletTransfers.length > 0 && (
              <div className="wallet-tip">
                <strong>সাম্প্রতিক ট্রান্সফার</strong>
                {walletTransfers.slice(0, 5).map(item => {
                  const from = wallets.find(w => w.id === item.fromWalletId)?.name || 'মুছে ফেলা ওয়ালেট'
                  const to = wallets.find(w => w.id === item.toWalletId)?.name || 'মুছে ফেলা ওয়ালেট'
                  return <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '8px 0', borderBottom: '1px solid #e8edf2' }}><p style={{ margin: 0 }}>{from} → {to} · {money(item.amount)} · {item.date}{item.note ? ` · ${item.note}` : ''}</p><div style={{ display: 'flex', gap: 6 }}><button type="button" className="icon-button" title="ট্রান্সফার পরিবর্তন" onClick={() => openEditTransfer(item)}><Pencil size={15} /></button><button type="button" className="icon-button delete-button" title="ট্রান্সফার মুছুন" onClick={() => deleteTransfer(item.id)}><Trash2 size={15} /></button></div></div>
                })}
              </div>
            )}
            <div className="wallet-tip">
              <strong>টিপস:</strong> নতুন আয় বা ব্যয় যোগ করার সময় সংশ্লিষ্ট ওয়ালেট নির্বাচন করলে প্রতিটি ওয়ালেটের ব্যালেন্স স্বয়ংক্রিয়ভাবে আপডেট হবে। ট্রান্সফার আয় বা ব্যয় হিসেবে গণনা হয় না।
            </div>
          </section>
        )}
        {/* TRANSACTIONS PAGE */}
        {activePage === 'transactions' && (
          <section className="panel page-panel">
            <div className="panel-heading">
              <div>
                <h3>সকল লেনদেন</h3>
                <p>তোমার আয় ও ব্যয়ের সম্পূর্ণ তালিকা</p>
              </div>
              <button
                className="primary-button"
                onClick={openAddTransaction}
              >
                <Plus size={18} /> যোগ করো
              </button>
            </div>
            <div className="summary-grid" style={{ marginBottom: 18 }}>
              <div className="summary-card"><span>তোমার কাছে পাওনা (ধার দিয়েছ)</span><h2>{money(receivableBalance)}</h2></div>
              <div className="summary-card expense-card"><span>তোমার দেনা (ধার নিয়েছ)</span><h2>{money(payableBalance)}</h2></div>
            </div>
            <p className="wallet-form-hint" style={{ marginBottom: 14 }}>ধার দেওয়ার সময় ব্যয় → “ধার দেওয়া”, ধার নেওয়ার সময় আয় → “ধার নেওয়া” বেছে নাও। ফেরত পেলে “ধার ফেরত পাওয়া”, ফেরত দিলে “ধার ফেরত দেওয়া” বেছে নাও। লেনদেনের নামে শুধু ব্যক্তির নাম লিখো (যেমন: রহিম) এবং ফেরতের সময় একই নাম ব্যবহার করো। এই চারটি হিসাব সাধারণ আয়/ব্যয় ও বাজেটের হিসাবে ধরা হবে না, তবে সংশ্লিষ্ট ওয়ালেটের ব্যালেন্সে প্রভাব ফেলবে।</p>
            {loanBalancesByPerson.length > 0 && <div className="wallet-tip" style={{ marginBottom: 16 }}><strong>ব্যক্তিভিত্তিক ধার-পাওনার হিসাব</strong>{loanBalancesByPerson.map(item => <p key={item.person} style={{ margin: '7px 0' }}>{item.person} — {item.receivable > 0 ? `তোমার কাছে পাওনা ${money(item.receivable)}` : ''}{item.receivable > 0 && item.payable > 0 ? ' · ' : ''}{item.payable > 0 ? `তোমার দেনা ${money(item.payable)}` : ''}</p>)}</div>}
            <div className="filters">
              <div className="search-box">
                <Search size={18} />
                <input
                  placeholder="নাম বা ক্যাটাগরি দিয়ে খুঁজুন..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              <select
                value={filter}
                onChange={e => setFilter(e.target.value)}
                aria-label="লেনদেনের ধরন"
              >
                <option value="all">সব লেনদেন</option>
                <option value="income">শুধু আয়</option>
                <option value="expense">শুধু ব্যয়</option>
              </select>
              <select
                value={categoryFilter}
                onChange={e => setCategoryFilter(e.target.value)}
                aria-label="ক্যাটাগরি"
              >
                <option value="all">সব ক্যাটাগরি</option>
                {[...categories.income, ...categories.expense].map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              <label className="filter-date">
                <span>শুরুর তারিখ</span>
                <input
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={e => setDateFrom(e.target.value)}
                />
              </label>
              <label className="filter-date">
                <span>শেষের তারিখ</span>
                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={e => setDateTo(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setSearch('')
                  setFilter('all')
                  setCategoryFilter('all')
                  setDateFrom('')
                  setDateTo('')
                }}
              >
                ফিল্টার মুছুন
              </button>
            </div>
            <p className="filter-result-count">
              মোট {filteredTransactions.length}টি লেনদেন পাওয়া গেছে
            </p>
            {transactionList(filteredTransactions)}
          </section>
        )}
        {/* AI FINANCIAL ASSISTANT - COMING SOON */}
        {activePage === 'assistant' && (
          <section className="panel page-panel" style={{ textAlign: 'center', padding: '48px 24px' }}>
            <div style={{ width: 76, height: 76, margin: '0 auto 20px', borderRadius: 22, display: 'grid', placeItems: 'center', background: '#e8f5f1', color: '#159b78' }}>
              <Bot size={38} />
            </div>
            <span style={{ display: 'inline-block', padding: '7px 14px', borderRadius: 30, background: '#fff4d6', color: '#946200', fontSize: 13, fontWeight: 700, marginBottom: 16 }}>
              COMING SOON
            </span>
            <h2 style={{ margin: '0 0 10px', color: '#172b4d' }}>PocketAI Assistant</h2>
            <p style={{ maxWidth: 520, margin: '0 auto 22px', color: '#64748b', lineHeight: 1.8 }}>
              তোমার ব্যক্তিগত AI আর্থিক সহকারী খুব শিগগিরই আসছে। এটি প্রস্তুত হলে তোমার আয়, ব্যয়, বাজেট ও সঞ্চয়ের তথ্য বিশ্লেষণ করে প্রয়োজনীয় পরামর্শ দিতে পারবে।
            </p>
            <div style={{ maxWidth: 440, margin: '0 auto', padding: 16, borderRadius: 14, background: '#f5f7fa', color: '#64748b', lineHeight: 1.7 }}>
              আপাতত AI সুবিধাটি বন্ধ রাখা হয়েছে। তোমার অন্যান্য সব PocketAI ফিচার স্বাভাবিকভাবে ব্যবহার করতে পারবে।
            </div>
          </section>
        )}
        {/* FINANCIAL CALENDAR PAGE */}
        {activePage === 'calendar' && (
          <section className="panel page-panel financial-calendar-page">
            <div className="panel-heading">
              <div>
                <h3>আর্থিক ক্যালেন্ডার</h3>
                <p>তারিখ অনুযায়ী তোমার আয়, ব্যয় ও নির্ধারিত পেমেন্ট দেখো</p>
              </div>
              <button className="secondary-button" onClick={() => { setCalendarMonth(today.slice(0, 7)); setSelectedCalendarDate(today) }}>আজ</button>
            </div>
            <div className="calendar-toolbar">
              <button className="icon-button" aria-label="আগের মাস" onClick={() => shiftCalendarMonth(-1)}>‹</button>
              <strong>{calendarMonthLabel}</strong>
              <button className="icon-button" aria-label="পরের মাস" onClick={() => shiftCalendarMonth(1)}>›</button>
            </div>
            <div className="calendar-legend">
              <span><i className="calendar-dot calendar-income-dot" /> আয়</span>
              <span><i className="calendar-dot calendar-expense-dot" /> ব্যয়</span>
              <span><i className="calendar-dot calendar-recurring-dot" /> নির্ধারিত</span>
            </div>
            <div className="financial-calendar-grid">
              {['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'].map(day => <div className="calendar-weekday" key={day}>{day}</div>)}
              {Array.from({ length: calendarFirstWeekday }, (_, index) => <div className="calendar-blank" key={`blank-${index}`} />)}
              {Array.from({ length: calendarDaysCount }, (_, index) => {
                const day = index + 1
                const dateKey = `${calendarMonth}-${String(day).padStart(2, '0')}`
                const events = calendarEventsByDate.get(dateKey) || []
                const dayIncome = events.filter(event => event.type === 'income' && !event.isRecurring).reduce((sum, event) => sum + Number(event.amount), 0)
                const dayExpense = events.filter(event => event.type === 'expense' && !event.isRecurring).reduce((sum, event) => sum + Number(event.amount), 0)
                const hasRecurring = events.some(event => event.isRecurring)
                return (
                  <button type="button" key={dateKey} className={`calendar-day ${selectedCalendarDate === dateKey ? 'calendar-day-selected' : ''} ${today === dateKey ? 'calendar-day-today' : ''}`} onClick={() => setSelectedCalendarDate(dateKey)}>
                    <span className="calendar-day-number">{day}</span>
                    <span className="calendar-day-markers">
                      {dayIncome > 0 && <i className="calendar-dot calendar-income-dot" />}
                      {dayExpense > 0 && <i className="calendar-dot calendar-expense-dot" />}
                      {hasRecurring && <i className="calendar-dot calendar-recurring-dot" />}
                    </span>
                    {dayIncome > 0 && <small className="calendar-day-income">+{money(dayIncome)}</small>}
                    {dayExpense > 0 && <small className="calendar-day-expense">−{money(dayExpense)}</small>}
                  </button>
                )
              })}
            </div>
            <div className="calendar-selected-panel">
              <div className="calendar-selected-heading">
                <div><h4>{new Date(`${selectedCalendarDate}T00:00:00`).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })}</h4><p>এই তারিখের কার্যক্রম</p></div>
                <span>{selectedCalendarEvents.length}টি</span>
              </div>
              {!selectedCalendarEvents.length ? <div className="empty">এই তারিখে কোনো লেনদেন বা নির্ধারিত পেমেন্ট নেই।</div> : (
                <div className="calendar-event-list">
                  {selectedCalendarEvents.map((event, index) => (
                    <div className="calendar-event-row" key={`${event.id}-${event.isRecurring ? 'r' : 't'}-${index}`}>
                      <div className={`calendar-event-icon ${event.type === 'income' ? 'calendar-event-income' : 'calendar-event-expense'}`}>{event.isRecurring ? <CalendarDays size={17} /> : categoryIcon(event.category)}</div>
                      <div className="transaction-info"><strong>{event.title}</strong><span>{event.category} · {event.isRecurring ? 'নিয়মিত পেমেন্ট' : 'সম্পন্ন লেনদেন'}</span></div>
                      <strong className={event.type === 'income' ? 'positive' : 'negative'}>{event.type === 'income' ? '+' : '−'}{money(event.amount)}</strong>
                      {event.isRecurring && <button className="text-button" onClick={() => changePage('recurring')}>দেখুন</button>}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <p className="recurring-note">ক্যালেন্ডারে সাধারণ লেনদেনের পাশাপাশি চালু নিয়মিত লেনদেনের সম্ভাব্য তারিখও দেখানো হয়। নির্ধারিত পেমেন্ট সম্পন্ন হলে নিয়মিত লেনদেন পেজ থেকে “লেনদেন যোগ” করো।</p>
          </section>
        )}
        {/* RECURRING TRANSACTIONS PAGE */}
        {activePage === 'recurring' && (
          <section className="panel page-panel">
            <div className="panel-heading">
              <div><h3>নিয়মিত লেনদেন</h3><p>প্রতি সপ্তাহ, মাস বা বছরে হওয়া লেনদেনের হিসাব রাখো</p></div>
              <button className="primary-button" onClick={openAddRecurring}><Plus size={18} /> নতুন নিয়ম যোগ</button>
            </div>
            <div className="recurring-summary">
              <div><strong>{recurringTransactions.filter(item => item.is_active).length}</strong><span>চালু নিয়ম</span></div>
              <div><strong>{dueRecurringTransactions.length}</strong><span>আজ বা আগের তারিখে বাকি</span></div>
            </div>
            {dueRecurringTransactions.length > 0 && <div className="recurring-due-banner"><AlertTriangle size={19} /><div><strong>{dueRecurringTransactions.length}টি লেনদেন যোগ করার সময় হয়েছে</strong><span>নিচের “লেনদেন যোগ” বাটনে চাপলে সাধারণ লেনদেনের তালিকায় যুক্ত হবে।</span></div></div>}
            {!recurringTransactions.length ? <div className="empty">এখনো কোনো নিয়মিত লেনদেন যোগ করা হয়নি।</div> : (
              <div className="recurring-list">
                {recurringTransactions.map(item => (
                  <div className={`recurring-row ${!item.is_active ? 'recurring-disabled' : ''}`} key={item.id}>
                    <div className="transaction-icon">{categoryIcon(item.category)}</div>
                    <div className="transaction-info"><strong>{item.title}</strong><span>{item.category} · {item.frequency === 'weekly' ? 'প্রতি সপ্তাহে' : item.frequency === 'monthly' ? 'প্রতি মাসে' : 'প্রতি বছরে'} · পরবর্তী তারিখ: {item.next_due_date}</span><small>{item.is_active ? (item.next_due_date <= today ? 'লেনদেন যোগ করা বাকি' : 'চালু') : 'বন্ধ'}</small></div>
                    <strong className={item.type === 'income' ? 'positive' : 'negative'}>{item.type === 'income' ? '+' : '−'}{money(item.amount)}</strong>
                    {item.is_active && item.next_due_date <= today && <button className="primary-button recurring-add-button" disabled={!!recurringBusyId} onClick={() => recordRecurring(item)}>{recurringBusyId === item.id ? 'যোগ হচ্ছে...' : 'লেনদেন যোগ'}</button>}
                    <button className="icon-button" title="পরিবর্তন" onClick={() => openEditRecurring(item)}><Pencil size={16} /></button>
                    <button className="icon-button" title={item.is_active ? 'বন্ধ করো' : 'চালু করো'} onClick={() => toggleRecurring(item)}>{item.is_active ? <span>Ⅱ</span> : <CheckCircle2 size={17} />}</button>
                    <button className="icon-button delete-button" title="মুছে ফেলো" onClick={() => deleteRecurring(item.id)}><Trash2 size={16} /></button>
                  </div>
                ))}
              </div>
            )}
            <p className="recurring-note">মনে রাখবে: অ্যাপ নিজে থেকে টাকা কেটে নেবে না বা স্বয়ংক্রিয়ভাবে লেনদেন তৈরি করবে না। নির্ধারিত তারিখে তুমি “লেনদেন যোগ” চাপলে তবেই হিসাবের তালিকায় যুক্ত হবে।</p>
          </section>
        )}
        {/* BUDGET PAGE */}
        {activePage === 'budgets' && (
          <section className="panel page-panel">
            <div className="panel-heading">
              <div>
                <h3>মাসিক বাজেট</h3>
                <p>খরচের সীমা নির্ধারণ করো</p>
              </div>
              <button
                className="primary-button"
                onClick={openAddBudget}
              >
                <Plus size={18} /> বাজেট যোগ
              </button>
            </div>
            <div className="summary-grid" style={{ marginBottom: 18 }}>
              <div className="summary-card"><span>এই মাসের মোট বাজেট</span><h2>{money(budgets.reduce((sum, item) => sum + item.amount, 0))}</h2></div>
              <div className="summary-card income-card"><span>বাজেটের মধ্যে খরচ</span><h2>{money(budgets.reduce((sum, item) => { const spent = monthlyExpenseTransactions.filter(t => t.category === item.category).reduce((s, t) => s + Number(t.amount), 0); return sum + Math.min(spent, item.amount) }, 0))}</h2></div>
              <div className="summary-card expense-card"><span>বাজেট ছাড়ানো অতিরিক্ত</span><h2>{money(budgets.reduce((sum, item) => { const spent = monthlyExpenseTransactions.filter(t => t.category === item.category).reduce((s, t) => s + Number(t.amount), 0); return sum + Math.max(0, spent - item.amount) }, 0))}</h2></div>
              <div className="summary-card"><span>বাজেট ছাড়া খরচ</span><h2>{money(monthlyExpenseTransactions.filter(t => !budgets.some(b => b.category === t.category)).reduce((sum, t) => sum + Number(t.amount), 0))}</h2></div>
            </div>
            {budgetAlerts.length > 0 && (
              <section className="budget-alerts" aria-live="polite">
                <div className="budget-alerts-heading">
                  <div>
                    <h4><AlertTriangle size={18} /> বাজেট সতর্কবার্তা</h4>
                    <p>এই মাসের খরচের ভিত্তিতে সতর্কতা</p>
                  </div>
                  <span className="budget-alert-count">
                    {budgetAlerts.length}টি সতর্কতা
                  </span>
                </div>
                {budgetAlerts.map(alert => (
                  <div
                    className={`budget-alert-item ${
                      alert.status === 'over'
                        ? 'budget-alert-over'
                        : 'budget-alert-warning'
                    }`}
                    key={alert.id}
                  >
                    <div className="budget-alert-icon">
                      {alert.status === 'over'
                        ? <AlertTriangle size={19} />
                        : <CheckCircle2 size={19} />}
                    </div>
                    <div className="budget-alert-content">
                      <strong>
                        {alert.category} — {
                          alert.status === 'over'
                            ? 'বাজেট অতিক্রম করেছে'
                            : 'বাজেটের ৮০% খরচ হয়েছে'
                        }
                      </strong>
                      <span>
                        {money(alert.spent)} / {money(alert.amount)}
                        {' · '}
                        {Math.round(alert.percent)}% ব্যবহৃত
                      </span>
                      <small>
                        {alert.status === 'over'
                          ? `${money(Math.abs(alert.remaining))} টাকা বেশি খরচ হয়েছে।`
                          : `আর ${money(alert.remaining)} টাকা খরচের সীমা বাকি।`}
                      </small>
                    </div>
                  </div>
                ))}
              </section>
            )}
            {budgets.length === 0 && (
              <div className="empty">
                এখনো কোনো বাজেট তৈরি করোনি।
              </div>
            )}
            {budgets.map(b => {
              const spent = monthlyTransactions
                .filter(t =>
                  t.type === 'expense' &&
                  !nonExpenseCategories.includes(t.category) &&
                  t.category === b.category
                )
                .reduce((s, t) => s + Number(t.amount), 0)
              const withinBudget = Math.min(spent, b.amount)
              const extraSpent = Math.max(0, spent - b.amount)
              const remainingBudget = Math.max(0, b.amount - spent)
              const percent = b.amount > 0
                ? Math.min(100, spent / b.amount * 100)
                : 0
              return (
                <div className="budget-item" key={b.id}>
                  <div className="budget-head">
                    <strong>{b.category}</strong>
                    <span>
                      {money(spent)} / {money(b.amount)}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${
                        percent >= 100 ? 'over-budget' : ''
                      }`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 9, fontSize: 13 }}>
                    <span style={{ color: '#16845b' }}>বাজেটের মধ্যে: {money(withinBudget)}</span>
                    <span style={{ color: extraSpent > 0 ? '#c65353' : '#718096' }}>অতিরিক্ত: {money(extraSpent)}</span>
                    <span style={{ color: '#718096' }}>বাকি: {money(remainingBudget)}</span>
                  </div>
                  <div className="budget-actions">
                    <small>{Math.round(percent)}% ব্যবহৃত</small>
                    <div className="goal-actions">
                      <button
                        className="icon-button"
                        title="বাজেট পরিবর্তন"
                        aria-label="বাজেট পরিবর্তন"
                        onClick={() => openEditBudget(b)}
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        className="icon-button delete-button"
                        title="বাজেট মুছে ফেলুন"
                        aria-label="বাজেট মুছে ফেলুন"
                        onClick={() => deleteBudget(b.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </section>
        )}
        {/* SAVINGS PAGE */}
        {activePage === 'savings' && (
          <section className="panel page-panel">
            <div className="panel-heading">
              <div>
                <h3>সঞ্চয়ের লক্ষ্য</h3>
                <p>তোমার স্বপ্ন পূরণের পরিকল্পনা</p>
              </div>
              <button
                className="primary-button"
                onClick={openAddGoal}
              >
                <Plus size={18} /> লক্ষ্য যোগ
              </button>
            </div>
            {goals.length === 0 && (
              <div className="empty">
                এখনো কোনো সঞ্চয়ের লক্ষ্য নেই।
              </div>
            )}
            {goals.map(g => {
              const percent = Math.min(
                100,
                g.saved / g.target * 100
              )
              return (
                <div className="goal-item" key={g.id}>
                  <div className="goal-icon">
                    <Target />
                  </div>
                  <div className="goal-details">
                    <div className="budget-head">
                      <strong>{g.title}</strong>
                      <span>
                        {money(g.saved)} / {money(g.target)}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <small>{Math.round(percent)}% সম্পন্ন</small>
                  </div>
                  <div className="goal-actions">
                    <button
                      className="secondary-button small-button"
                      onClick={() => addSavings(g.id)}
                    >
                      + জমা
                    </button>
                    <button
                      className="icon-button"
                      title="লক্ষ্য পরিবর্তন"
                      aria-label="লক্ষ্য পরিবর্তন"
                      onClick={() => openEditGoal(g)}
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      className="icon-button delete-button"
                      title="লক্ষ্য মুছে ফেলুন"
                      aria-label="লক্ষ্য মুছে ফেলুন"
                      onClick={() => deleteGoal(g.id)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              )
            })}
          </section>
        )}
        {/* REPORTS PAGE */}
        {activePage === 'reports' && (
          <>
            <section className="summary-grid">
              <div className="summary-card total-card">
                <span>মোট ব্যালেন্স</span>
                <h2>{money(balance)}</h2>
              </div>
              <div className="summary-card income-card">
                <span>মোট আয়</span>
                <h2>
                  {money(
                    reportIncomeTransactions
                      .reduce((s, t) => s + Number(t.amount), 0)
                  )}
                </h2>
              </div>
              <div className="summary-card expense-card">
                <span>মোট ব্যয়</span>
                <h2>
                  {money(
                    reportExpenseTransactions
                      .reduce((s, t) => s + Number(t.amount), 0)
                  )}
                </h2>
              </div>
            </section>
            <section className="panel chart-panel report-chart">
              <div className="panel-heading">
                <div>
                  <h3>আয় ও ব্যয়ের রিপোর্ট</h3>
                  <p>গত ছয় মাস</p>
                </div>
              </div>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis dataKey="month" />
                    <Tooltip formatter={v => money(v)} />
                    <Area
                      dataKey="আয়"
                      stroke="#159b78"
                      fill="#d9f2e9"
                    />
                    <Area
                      dataKey="ব্যয়"
                      stroke="#e77973"
                      fill="#fbe4e2"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
            <button
              className="primary-button export-button"
              onClick={exportReportPDF}
              style={{ marginRight: '10px', marginBottom: '10px' }}
            >
              PDF রিপোর্ট ডাউনলোড
            </button>
            <button
              className="secondary-button export-button"
              onClick={() => {
                const rows = [
                  ['শিরোনাম', 'ধরন', 'ক্যাটাগরি', 'পরিমাণ', 'তারিখ'],
                  ...transactions.map(t => [
                    t.title,
                    t.type,
                    t.category,
                    t.amount,
                    t.date
                  ])
                ]
                const csv = '\uFEFF' + rows
                  .map(r =>
                    r.map(v =>
                      `"${String(v).replaceAll('"', '""')}"`
                    ).join(',')
                  )
                  .join('\n')
                const url = URL.createObjectURL(
                  new Blob([csv], {
                    type: 'text/csv;charset=utf-8;'
                  })
                )
                const a = document.createElement('a')
                a.href = url
                a.download = 'pocketai-report.csv'
                a.click()
                URL.revokeObjectURL(url)
              }}
            >
              রিপোর্ট CSV ডাউনলোড
            </button>
          </>
        )}
        {/* SETTINGS PAGE */}
        {activePage === 'settings' && (
          <section className="panel page-panel">
            <h3>সেটিংস</h3>
            <p className="settings-note">
              PocketAI-এর ব্যক্তিগত ব্যবহারের সেটিংস।
            </p>
            <div className="settings-row">
              <div>
                <strong>মুদ্রা</strong>
                <span>বাংলাদেশি টাকা (BDT)</span>
              </div>
              <strong>৳ BDT</strong>
            </div>
            <div className="settings-row">
              <div>
                <strong>ডেটা সংরক্ষণ</strong>
                <span>Supabase Cloud Database</span>
              </div>
              <span className="local-badge">সক্রিয়</span>
            </div>
            <p className="settings-note">
              তোমার তথ্য এই অ্যাকাউন্টের সঙ্গে Cloud-এ সংরক্ষিত থাকে।
              Logout করলে তথ্য মুছে যাবে না।
            </p>
            <button
              className="danger-outline"
              onClick={handleLogout}
            >
              Logout
            </button>
          </section>
        )}
        <footer className="footer">
          © 2026 PocketAI · তোমার স্মার্ট অর্থ ব্যবস্থাপক
        </footer>
      </main>
      {/* TRANSACTION MODAL */}
      {showTransaction && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setShowTransaction(false)
            setEditingTransactionId(null)
          }}
        >
          <form
            className="modal"
            onSubmit={addTransaction}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>
                  {editingTransactionId
                    ? 'লেনদেন পরিবর্তন'
                    : 'নতুন লেনদেন'}
                </h3>
                <p>তোমার আয় অথবা ব্যয়ের তথ্য দাও</p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  setShowTransaction(false)
                  setEditingTransactionId(null)
                }}
              >
                <X />
              </button>
            </div>
            <label>লেনদেনের ধরন</label>
            <div className="type-switch">
              <button
                type="button"
                className={
                  form.type === 'income' ? 'selected-income' : ''
                }
                onClick={() => setForm({
                  ...form,
                  type: 'income',
                  category: 'বেতন'
                })}
              >
                আয়
              </button>
              <button
                type="button"
                className={
                  form.type === 'expense' ? 'selected-expense' : ''
                }
                onClick={() => setForm({
                  ...form,
                  type: 'expense',
                  category: 'খাবার'
                })}
              >
                ব্যয়
              </button>
            </div>
            <label>লেনদেনের নাম</label>
            <input
              required
              placeholder="যেমন: দুপুরের খাবার"
              maxLength={100}
              value={form.title}
              onChange={e => setForm({
                ...form,
                title: e.target.value
              })}
            />
            <label>পরিমাণ (টাকা)</label>
            <input
              required
              type="number"
              min="1"
              max={MAX_AMOUNT}
              step="any"
              placeholder="যেমন: ৫০০"
              value={form.amount}
              onChange={e => setForm({
                ...form,
                amount: e.target.value
              })}
            />
            <label>ক্যাটাগরি</label>
            <select
              value={form.category}
              onChange={e => setForm({
                ...form,
                category: e.target.value
              })}
            >
              {categories[form.type].map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {form.category === 'বাসা থেকে টাকা' && <p className="wallet-form-hint">বাসা/পরিবার থেকে পাওয়া টাকা এখানে যোগ করো। লেনদেনের নামে কে টাকা পাঠিয়েছে লিখতে পারো।</p>}
            {form.category === 'বাসায় টাকা পাঠানো' && <p className="wallet-form-hint">বাসায় বা পরিবারের কাউকে পাঠানো টাকার হিসাব এখানে রাখো।</p>}
            {['ধার দেওয়া', 'ধার নেওয়া', 'ধার ফেরত পাওয়া', 'ধার ফেরত দেওয়া'].includes(form.category) && <p className="wallet-form-hint">লেনদেনের নামে ব্যক্তির নাম লিখো, যেমন: রহিম। ধার দেওয়া/নেওয়া ও ফেরত দেওয়ার হিসাব আলাদা থাকবে; সাধারণ আয়-ব্যয় বা বাজেটের সঙ্গে মিশবে না।</p>}
            <label>কোন ওয়ালেট থেকে/তে?</label>
            <select
              value={form.walletId}
              onChange={e => setForm({ ...form, walletId: e.target.value })}
            >
              <option value="">ওয়ালেট নির্ধারণ করিনি</option>
              {wallets.map(wallet => (
                <option key={wallet.id} value={wallet.id}>{wallet.name} ({walletTypeLabels[wallet.wallet_type]})</option>
              ))}
            </select>
            {wallets.length === 0 && (
              <p className="wallet-form-hint">ওয়ালেট ব্যবহার করতে আগে “ওয়ালেট” মেনু থেকে একটি ওয়ালেট তৈরি করো।</p>
            )}
            <label>তারিখ</label>
            <input
              required
              type="date"
              value={form.date}
              onChange={e => setForm({
                ...form,
                date: e.target.value
              })}
            />
            <button
              className="primary-button submit-button"
              type="submit"
            >
              {editingTransactionId
                ? 'পরিবর্তন সংরক্ষণ'
                : 'লেনদেন সংরক্ষণ করো'}
            </button>
          </form>
        </div>
      )}
      {/* WALLET TRANSFER MODAL */}
      {showTransfer && (
        <div className="modal-backdrop" onClick={() => { setShowTransfer(false); setEditingTransferId(null) }}>
          <form className="modal" onSubmit={saveTransfer} onClick={e => e.stopPropagation()}>
            <div className="modal-heading">
              <div><h3>{editingTransferId ? 'ট্রান্সফার পরিবর্তন' : 'ওয়ালেট ট্রান্সফার'}</h3><p>এক ওয়ালেট থেকে অন্য ওয়ালেটে টাকা পাঠাও</p></div>
              <button type="button" className="icon-button" onClick={() => { setShowTransfer(false); setEditingTransferId(null) }}><X /></button>
            </div>
            <label>যে ওয়ালেট থেকে পাঠাবে</label>
            <select required value={transferForm.fromWalletId} onChange={e => {
              const nextFromId = String(e.target.value)
              setTransferForm(current => ({
                ...current,
                fromWalletId: nextFromId,
                toWalletId: String(current.toWalletId) === nextFromId
                  ? String(wallets.find(wallet => String(wallet.id) !== nextFromId)?.id || '')
                  : current.toWalletId
              }))
            }}>
              {wallets.map(wallet => <option key={wallet.id} value={String(wallet.id)}>{wallet.name} · ব্যালেন্স {money(walletBalance(wallet))}</option>)}
            </select>
            <label>যে ওয়ালেটে পাবে</label>
            <select required value={transferForm.toWalletId} onChange={e => setTransferForm(current => ({ ...current, toWalletId: String(e.target.value) }))}>
              {wallets.filter(wallet => String(wallet.id) !== String(transferForm.fromWalletId)).map(wallet => <option key={wallet.id} value={String(wallet.id)}>{wallet.name}</option>)}
            </select>
            <label>পরিমাণ (টাকা)</label>
            <input required type="number" min="1" max={MAX_AMOUNT} step="any" placeholder="যেমন: ৫০০" value={transferForm.amount} onChange={e => setTransferForm(current => ({ ...current, amount: e.target.value }))} />
            <label>তারিখ</label>
            <input required type="date" value={transferForm.date} onChange={e => setTransferForm(current => ({ ...current, date: e.target.value }))} />
            <label>নোট (ঐচ্ছিক)</label>
            <input maxLength={120} placeholder="যেমন: নিজের বিকাশে পাঠালাম" value={transferForm.note} onChange={e => setTransferForm(current => ({ ...current, note: e.target.value }))} />
            <p className="wallet-form-hint">এই ট্রান্সফার মোট আয় বা ব্যয় পরিবর্তন করবে না। শুধু দুই ওয়ালেটের ব্যালেন্স বদলাবে।</p>
            <button className="primary-button submit-button" type="submit">{editingTransferId ? 'পরিবর্তন সংরক্ষণ' : 'ট্রান্সফার নিশ্চিত করো'}</button>
          </form>
        </div>
      )}
      {/* WALLET MODAL */}
      {showWallet && (
        <div className="modal-backdrop" onClick={() => { setShowWallet(false); setEditingWalletId(null) }}>
          <form className="modal" onSubmit={saveWallet} onClick={e => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <h3>{editingWalletId ? 'ওয়ালেট পরিবর্তন' : 'নতুন ওয়ালেট তৈরি'}</h3>
                <p>তোমার টাকা কোথায় রাখা আছে তা যোগ করো</p>
              </div>
              <button type="button" className="icon-button" onClick={() => { setShowWallet(false); setEditingWalletId(null) }}><X /></button>
            </div>
            <label>ওয়ালেটের নাম</label>
            <input required maxLength={60} value={walletForm.name} placeholder="যেমন: আমার বিকাশ" onChange={e => setWalletForm({ ...walletForm, name: e.target.value })} />
            <label>ওয়ালেটের ধরন</label>
            <select value={walletForm.wallet_type} onChange={e => setWalletForm({ ...walletForm, wallet_type: e.target.value })}>
              <option value="cash">নগদ টাকা</option>
              <option value="bkash">বিকাশ</option>
              <option value="nagad">নগদ</option>
              <option value="rocket">রকেট</option>
              <option value="bank">ব্যাংক</option>
              <option value="other">অন্যান্য</option>
            </select>
            <label>শুরুর ব্যালেন্স (টাকা)</label>
            <input required type="number" min="0" max={MAX_AMOUNT} step="any" value={walletForm.opening_balance} onChange={e => setWalletForm({ ...walletForm, opening_balance: e.target.value })} />
            <button className="primary-button submit-button" type="submit">{editingWalletId ? 'পরিবর্তন সংরক্ষণ' : 'ওয়ালেট সংরক্ষণ'}</button>
          </form>
        </div>
      )}
      {/* RECURRING TRANSACTION MODAL */}
      {showRecurring && (
        <div className="modal-backdrop" onClick={() => { setShowRecurring(false); setEditingRecurringId(null) }}>
          <form className="modal" onSubmit={saveRecurring} onClick={e => e.stopPropagation()}>
            <div className="modal-heading"><h3>{editingRecurringId ? 'নিয়মিত লেনদেন পরিবর্তন' : 'নতুন নিয়মিত লেনদেন'}</h3><button type="button" className="icon-button" onClick={() => { setShowRecurring(false); setEditingRecurringId(null) }}><X /></button></div>
            <label>লেনদেনের নাম</label><input required maxLength={100} value={recurringForm.title} placeholder="যেমন: বাসা ভাড়া" onChange={e => setRecurringForm({ ...recurringForm, title: e.target.value })} />
            <label>লেনদেনের ধরন</label><div className="type-toggle"><button type="button" className={recurringForm.type === 'expense' ? 'type-active' : ''} onClick={() => setRecurringForm({ ...recurringForm, type: 'expense', category: 'বিল' })}>ব্যয়</button><button type="button" className={recurringForm.type === 'income' ? 'type-active' : ''} onClick={() => setRecurringForm({ ...recurringForm, type: 'income', category: 'বেতন' })}>আয়</button></div>
            <label>পরিমাণ (টাকা)</label><input required type="number" min="1" max={MAX_AMOUNT} step="any" value={recurringForm.amount} placeholder="যেমন: ১২০০০" onChange={e => setRecurringForm({ ...recurringForm, amount: e.target.value })} />
            <label>ক্যাটাগরি</label><select value={recurringForm.category} onChange={e => setRecurringForm({ ...recurringForm, category: e.target.value })}>{categories[recurringForm.type].map(category => <option key={category} value={category}>{category}</option>)}</select>
            <label>কতদিন পরপর?</label><select value={recurringForm.frequency} onChange={e => setRecurringForm({ ...recurringForm, frequency: e.target.value })}><option value="weekly">প্রতি সপ্তাহে</option><option value="monthly">প্রতি মাসে</option><option value="yearly">প্রতি বছরে</option></select>
            <label>পরবর্তী লেনদেনের তারিখ</label><input required type="date" value={recurringForm.next_due_date} onChange={e => setRecurringForm({ ...recurringForm, next_due_date: e.target.value })} />
            <button className="primary-button submit-button" type="submit">{editingRecurringId ? 'পরিবর্তন সংরক্ষণ' : 'নিয়ম সংরক্ষণ করো'}</button>
          </form>
        </div>
      )}
      {/* BUDGET MODAL */}
      {showBudget && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setShowBudget(false)
            setEditingBudgetId(null)
          }}
        >
          <form
            className="modal"
            onSubmit={addBudget}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-heading">
              <h3>
                {editingBudgetId
                  ? 'বাজেট পরিবর্তন'
                  : 'মাসিক বাজেট তৈরি'}
              </h3>
              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  setShowBudget(false)
                  setEditingBudgetId(null)
                }}
              >
                <X />
              </button>
            </div>
            <label>ক্যাটাগরি</label>
            <select
              value={budgetForm.category}
              onChange={e => setBudgetForm({
                ...budgetForm,
                category: e.target.value
              })}
            >
              {categories.expense.map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <label>বাজেটের পরিমাণ</label>
            <input
              type="number"
              min="1"
              required
              max={MAX_AMOUNT}
              step="any"
              placeholder="যেমন: ৫০০০"
              value={budgetForm.amount}
              onChange={e => setBudgetForm({
                ...budgetForm,
                amount: e.target.value
              })}
            />
            <button
              className="primary-button submit-button"
              type="submit"
            >
              {editingBudgetId
                ? 'পরিবর্তন সংরক্ষণ'
                : 'বাজেট সংরক্ষণ'}
            </button>
          </form>
        </div>
      )}
      {/* SAVINGS GOAL MODAL */}
      {showGoal && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setShowGoal(false)
            setEditingGoalId(null)
          }}
        >
          <form
            className="modal"
            onSubmit={addGoal}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-heading">
              <h3>
                {editingGoalId
                  ? 'সঞ্চয়ের লক্ষ্য পরিবর্তন'
                  : 'নতুন সঞ্চয়ের লক্ষ্য'}
              </h3>
              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  setShowGoal(false)
                  setEditingGoalId(null)
                }}
              >
                <X />
              </button>
            </div>
            <label>লক্ষ্যের নাম</label>
            <input
              required
              placeholder="যেমন: নতুন ল্যাপটপ"
              maxLength={100}
              value={goalForm.title}
              onChange={e => setGoalForm({
                ...goalForm,
                title: e.target.value
              })}
            />
            <label>লক্ষ্যের পরিমাণ</label>
            <input
              required
              type="number"
              min="1"
              max={MAX_AMOUNT}
              step="any"
              placeholder="যেমন: ৫০০০০"
              value={goalForm.target}
              onChange={e => setGoalForm({
                ...goalForm,
                target: e.target.value
              })}
            />
            <button
              className="primary-button submit-button"
              type="submit"
            >
              {editingGoalId
                ? 'পরিবর্তন সংরক্ষণ'
                : 'লক্ষ্য সংরক্ষণ'}
            </button>
          </form>
        </div>
      )}
      {notice && (
        <div className="toast">{notice}</div>
      )}
    </div>
  )
}
export default App
