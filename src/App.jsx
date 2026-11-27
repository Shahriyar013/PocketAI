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
  income: ['বেতন', 'ব্যবসা', 'ফ্রিল্যান্সিং', 'অন্যান্য আয়'],
  expense: ['খাবার', 'যাতায়াত', 'কেনাকাটা', 'বিল', 'শিক্ষা', 'অন্যান্য ব্যয়']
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
    date: today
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
      setBudgets([])
      setGoals([])
      setRecurringTransactions([])
      return
    }
    let active = true
    async function loadCloudData() {
      setDataLoading(true)
      const userId = session.user.id
      const [txResult, budgetResult, goalResult, recurringResult] = await Promise.all([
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
          .order('next_due_date', { ascending: true })
      ])
      if (!active) return
      const firstError =
        txResult.error || budgetResult.error || goalResult.error || recurringResult.error
      if (firstError) {
        notify(`ডেটা লোড করা যায়নি: ${firstError.message}`)
      } else {
        setTransactions((txResult.data || []).map(row => ({
          id: row.id,
          title: row.title,
          type: row.type,
          category: row.category || 'অন্যান্য',
          amount: Number(row.amount),
          date: row.transaction_date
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
      date: today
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
      date: t.date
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
          transaction_date: form.date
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
              date: data.transaction_date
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
          transaction_date: form.date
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
        date: data.transaction_date
      }, ...prev])
      notify('লেনদেন Cloud-এ সংরক্ষণ হয়েছে!')
    }
    setForm({
      title: '',
      type: 'expense',
      category: 'খাবার',
      amount: '',
      date: today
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
    const totalIncome = transactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount), 0)
    const totalExpense = transactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount), 0)
    const escapeHTML = value => String(value ?? '').replace(/[&<>\"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;'
    }[char]))
    const transactionRows = transactions.length
      ? transactions.map((t, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(t.title)}</td>
            <td>${t.type === 'income' ? 'আয়' : 'ব্যয়'}</td>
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
          .footer { margin-top: 18px; color: #94a3b8; font-size: 10px; text-align: center; }
          @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <h1>📊 PocketAI — আর্থিক রিপোর্ট</h1>
        <p class="subtitle">রিপোর্ট তৈরির তারিখ: ${escapeHTML(getLocalDateString())}</p>
        <div class="summary">
          <div class="summary-card"><span>মোট ব্যালেন্স</span><strong>${escapeHTML(money(totalIncome - totalExpense))}</strong></div>
          <div class="summary-card"><span>মোট আয়</span><strong>${escapeHTML(money(totalIncome))}</strong></div>
          <div class="summary-card"><span>মোট ব্যয়</span><strong>${escapeHTML(money(totalExpense))}</strong></div>
        </div>
        <h2>সকল লেনদেন</h2>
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
          <span>{t.category} · {t.date}</span>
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
  const income = monthlyTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount), 0)
  const expense = monthlyTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount), 0)
  // BUDGET ALERTS: category-wise spending for the selected month
  const budgetAlerts = budgets.map(budget => {
    const spent = monthlyTransactions
      .filter(t =>
        t.type === 'expense' &&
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
  const balance = transactions.reduce(
    (sum, t) => sum + (
      t.type === 'income'
        ? Number(t.amount)
        : -Number(t.amount)
    ),
    0
  )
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
        .filter(t => t.type === 'income')
        .reduce((s, t) => s + Number(t.amount), 0),
      ব্যয়: items
        .filter(t => t.type === 'expense')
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
                  t.category === b.category
                )
                .reduce((s, t) => s + Number(t.amount), 0)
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
                    transactions
                      .filter(t => t.type === 'income')
                      .reduce((s, t) => s + Number(t.amount), 0)
                  )}
                </h2>
              </div>
              <div className="summary-card expense-card">
                <span>মোট ব্যয়</span>
                <h2>
                  {money(
                    transactions
                      .filter(t => t.type === 'expense')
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
