'use client'
import { useState, useEffect } from 'react'
import { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

interface Deal {
  id: string
  title: string
  amount: number
  status: string
}

export default function Home() {
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [deals, setDeals] = useState<Deal[]>([])
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [status, setStatus] = useState('Новая')

  const fetchDeals = async () => {
    const { data } = await supabase
      .from('deals')
      .select('*')
      .order('created_at', { ascending: false })
    if (data) setDeals(data)
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) fetchDeals()
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) fetchDeals()
    })

    return () => subscription.unsubscribe()
  }, [])

  const handleAuth = async (type: 'LOGIN' | 'SIGNUP') => {
    const { error } = type === 'LOGIN'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    if (error) alert(error.message)
    else if (type === 'SIGNUP') alert('Регистрация успешна! Теперь можно войти.')
  }

  const addDeal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title) return
    await supabase.from('deals').insert([{ title, amount: Number(amount), status }])
    setTitle('')
    setAmount('')
    fetchDeals()
  }

  const updateStatus = async (id: string, newStatus: string) => {
    await supabase.from('deals').update({ status: newStatus }).eq('id', id)
    fetchDeals()
  }

  const deleteDeal = async (id: string) => {
    await supabase.from('deals').delete().eq('id', id)
    fetchDeals()
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-sm space-y-4">
          <h1 className="text-2xl font-bold text-center text-gray-800">Трекер продаж</h1>
          <input
            type="email"
            placeholder="Email"
            className="w-full p-2 border rounded text-black"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder="Пароль (минимум 6 символов)"
            className="w-full p-2 border rounded text-black"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex gap-2">
            <button onClick={() => handleAuth('LOGIN')} className="w-1/2 bg-blue-600 text-white p-2 rounded hover:bg-blue-700">
              Войти
            </button>
            <button onClick={() => handleAuth('SIGNUP')} className="w-1/2 bg-gray-200 text-gray-800 p-2 rounded hover:bg-gray-300">
              Регистрация
            </button>
          </div>
        </div>
      </div>
    )
  }

  const totalWon = deals
    .filter((d) => d.status === 'Успешно')
    .reduce((sum, d) => sum + Number(d.amount), 0)

  return (
    <div className="min-h-screen bg-gray-50 p-6 text-gray-800">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm">
          <div>
            <h1 className="text-xl font-bold">Мои продажи</h1>
            <p className="text-sm text-gray-500">{session.user.email}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-500">Выручка (Успешно):</p>
            <p className="text-xl font-bold text-green-600">{totalWon.toLocaleString()} ₽</p>
          </div>
          <button onClick={() => supabase.auth.signOut()} className="text-sm text-red-600 hover:underline">
            Выйти
          </button>
        </div>

        <form onSubmit={addDeal} className="bg-white p-4 rounded-lg shadow-sm flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Название сделки / Клиент"
            className="flex-1 min-w-[200px] p-2 border rounded"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            type="number"
            placeholder="Сумма"
            className="w-32 p-2 border rounded"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <select
            className="p-2 border rounded"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="Новая">Новая</option>
            <option value="В работе">В работе</option>
            <option value="Успешно">Успешно</option>
            <option value="Отказ">Отказ</option>
          </select>
          <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
            Добавить
          </button>
        </form>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100 border-b text-sm text-gray-600">
                <th className="p-3">Сделка</th>
                <th className="p-3">Сумма</th>
                <th className="p-3">Статус</th>
                <th className="p-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody>
              {deals.map((deal) => (
                <tr key={deal.id} className="border-b hover:bg-gray-50">
                  <td className="p-3 font-medium">{deal.title}</td>
                  <td className="p-3">{Number(deal.amount).toLocaleString()} ₽</td>
                  <td className="p-3">
                    <select
                      value={deal.status}
                      onChange={(e) => updateStatus(deal.id, e.target.value)}
                      className="p-1 border rounded text-sm bg-white"
                    >
                      <option value="Новая">Новая</option>
                      <option value="В работе">В работе</option>
                      <option value="Успешно">Успешно</option>
                      <option value="Отказ">Отказ</option>
                    </select>
                  </td>
                  <td className="p-3 text-right">
                    <button onClick={() => deleteDeal(deal.id)} className="text-red-500 text-sm hover:underline">
                      Удалить
                    </button>
                  </td>
                </tr>
              ))}
              {deals.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-gray-400">Сделок пока нет</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}