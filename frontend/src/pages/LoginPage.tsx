import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthField, AuthLayout, authMessage, isEmail } from '../components/AuthLayout';
import { supabase } from '../lib/supabase';

const LoginPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      toast.success('Welcome back');
      navigate('/dashboard');
    } catch (error) {
      setError(authMessage(error, 'Signing in did not work.'));
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      model="lock"
      accent="#ee9160"
      title="Welcome back"
      text="Sign in and pick up where you stopped."
      state={loading ? 'busy' : error ? 'failed' : 'idle'}
      error={error}
      filled={Number(isEmail(email)) + Number(password.length > 0)}
    >
      <form onSubmit={handleLogin}>
        <AuthField id="email" label="Email" type="email" autoComplete="email" required value={email} onValue={setEmail} />
        <AuthField id="password" label="Password" type="password" autoComplete="current-password" required value={password} onValue={setPassword} />
        <Link to="/forgot-password" className="link auth__forgot">Forgot your password?</Link>
        <button type="submit" className="button button--wide" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="auth__more">New here? <Link to="/signup" className="link">Create an account</Link></p>
    </AuthLayout>
  );
};

export default LoginPage;
