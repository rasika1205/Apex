import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthField, AuthLayout, authMessage, isEmail } from '../components/AuthLayout';
import { supabase } from '../lib/supabase';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleResetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) throw error;
      setSent(true);
    } catch (error) {
      setError(authMessage(error, 'The email could not be sent.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      model="envelope"
      accent="#e58496"
      title={sent ? 'Check your inbox' : 'Reset your password'}
      text={sent ? `We sent a link to ${email}. It signs you in without your password.` : 'Tell us your email and we send you a link that signs you in.'}
      state={sent ? 'done' : loading ? 'busy' : error ? 'failed' : 'idle'}
      error={error}
      filled={sent ? 3 : Number(isEmail(email))}
    >
      {sent ? (
        <Link to="/login" className="button button--wide">Back to sign in</Link>
      ) : (
        <>
          <form onSubmit={handleResetPassword}>
            <AuthField id="email" label="Email" type="email" autoComplete="email" required value={email} onValue={setEmail} />
            <button type="submit" className="button button--wide" disabled={loading}>{loading ? 'Sending…' : 'Send the link'}</button>
          </form>
          <p className="auth__more">Remembered it? <Link to="/login" className="link">Sign in</Link></p>
        </>
      )}
    </AuthLayout>
  );
};

export default ForgotPasswordPage;
