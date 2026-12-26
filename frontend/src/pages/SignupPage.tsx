import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthField, AuthLayout, authMessage, isEmail } from '../components/AuthLayout';
import { supabase } from '../lib/supabase';

const PASSWORD_LENGTH = 6;

const SignupPage = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignup = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name: name.trim() } } });
      if (error) throw error;
      // With a session the way into the app opens by itself.
      if (data.session) toast.success('Your account is ready.');
      else {
        toast.success('Almost there: open the link that we sent to your email.');
        setLoading(false);
      }
    } catch (error) {
      setError(authMessage(error, 'Your account could not be created.'));
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      model="pass"
      accent="#6cbdd0"
      title="Create your account"
      text="Three fields, and you stand on the first steps."
      state={loading ? 'busy' : error ? 'failed' : 'idle'}
      error={error}
      filled={Number(name.trim().length > 1) + Number(isEmail(email)) + Number(password.length >= PASSWORD_LENGTH)}
    >
      <form onSubmit={handleSignup}>
        <AuthField id="name" label="Full name" autoComplete="name" required value={name} onValue={setName} />
        <AuthField id="email" label="Email" type="email" autoComplete="email" required value={email} onValue={setEmail} />
        <AuthField
          id="password" label="Password" type="password" autoComplete="new-password" required minLength={PASSWORD_LENGTH}
          hint={`At least ${PASSWORD_LENGTH} characters`} value={password} onValue={setPassword}
        />
        <button type="submit" className="button button--wide" disabled={loading}>{loading ? 'Creating your account…' : 'Create account'}</button>
      </form>
      <p className="auth__more">Already have an account? <Link to="/login" className="link">Sign in</Link></p>
    </AuthLayout>
  );
};

export default SignupPage;
