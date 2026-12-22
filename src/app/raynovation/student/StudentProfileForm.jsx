'use client';

import Image from 'next/image';
import { useActionState, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Check, ImageOff, Save } from 'lucide-react';
import { saveStudentProfileAction } from './profile-actions';

function initials(value) {
  return String(value || 'Student').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

export default function StudentProfileForm({ profile, fallbackName, profileImageUrl }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveStudentProfileAction, null);
  const [previewUrl, setPreviewUrl] = useState(profileImageUrl);
  const [removeImage, setRemoveImage] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (state?.success) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setRemoveImage(false);
      setPreviewUrl(profileImageUrl);
      router.refresh();
    }
  }, [state?.success, profileImageUrl, router]);

  useEffect(() => () => {
    if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function choosePhoto(event) {
    const file = event.target.files?.[0] || null;
    setSelectedFile(file);
    setRemoveImage(false);
    setPreviewUrl(file ? URL.createObjectURL(file) : profileImageUrl);
  }

  function clearPhoto() {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setPreviewUrl(null);
    setRemoveImage(true);
  }

  return (
    <form className="ryst-profile-form" action={action}>
      <section className="ryst-profile-panel ryst-profile-identity">
        <div className="ryst-profile-section-head">
          <div><span className="ryst-eyebrow">YOUR IDENTITY</span><h2>Profile photo</h2><p>This helps your cohort recognise you in the student space.</p></div>
        </div>
        <div className="ryst-profile-photo-row">
          <span className="ryst-profile-photo" aria-label={previewUrl ? 'Current profile photo' : 'Profile photo placeholder'}>
            {previewUrl ? <Image src={previewUrl} alt="" fill sizes="96px" unoptimized /> : <span>{initials(profile.display_name || fallbackName)}</span>}
          </span>
          <div className="ryst-profile-photo-actions">
            <label className="ryst-profile-upload">
              <Camera size={16} aria-hidden="true" />
              <span>{previewUrl ? 'Change photo' : 'Add a photo'}</span>
              <input ref={fileInputRef} type="file" name="profile_image" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
            </label>
            {previewUrl ? <button className="ryst-profile-remove" type="button" onClick={clearPhoto}><ImageOff size={15} aria-hidden="true" /> Remove photo</button> : null}
            <small>JPG, PNG or WebP · 2 MB max</small>
            {selectedFile ? <small className="ryst-profile-file-name">{selectedFile.name}</small> : null}
          </div>
        </div>
        <input type="hidden" name="remove_profile_image" value={removeImage ? 'on' : ''} />
      </section>

      <section className="ryst-profile-panel">
        <div className="ryst-profile-section-head">
          <div><span className="ryst-eyebrow">NAMES</span><h2>How we address you</h2><p>Your display name appears in your dashboard. Your certificate name is used on certificates issued from now on.</p></div>
        </div>
        <div className="ryst-profile-field-grid">
          <label className="ryst-profile-field"><span>Display name</span><input name="display_name" defaultValue={profile.display_name || ''} maxLength={80} placeholder={fallbackName} autoComplete="nickname" /><small>Leave blank to use your account name.</small></label>
          <label className="ryst-profile-field"><span>Name on certificate <b aria-hidden="true">*</b></span><input name="certificate_name" defaultValue={profile.certificate_name || fallbackName} maxLength={100} autoComplete="name" required /><small>Check spelling and capitalisation before saving.</small></label>
        </div>
      </section>

      <section className="ryst-profile-panel">
        <div className="ryst-profile-section-head">
          <div><span className="ryst-eyebrow">CONTACT</span><h2>Stay connected</h2><p>Your sign-in email stays linked to this account. Add the numbers you use for programme communication.</p></div>
        </div>
        <div className="ryst-profile-field-grid">
          <label className="ryst-profile-field"><span>Email address</span><input value={profile.email || ''} readOnly aria-readonly="true" /><small>Contact support if you need to change your sign-in email.</small></label>
          <label className="ryst-profile-field"><span>Phone number</span><input name="phone" type="tel" defaultValue={profile.phone || ''} maxLength={32} autoComplete="tel" placeholder="+234 800 000 0000" /></label>
          <label className="ryst-profile-field"><span>WhatsApp number</span><input name="whatsapp_number" type="tel" defaultValue={profile.whatsapp_number || ''} maxLength={32} autoComplete="tel-national" placeholder="Same as phone if left blank" /><small>Include the country code when it is different.</small></label>
        </div>
      </section>

      <section className="ryst-profile-panel">
        <div className="ryst-profile-section-head">
          <div><span className="ryst-eyebrow">LEARNING PROFILE</span><h2>What you’re working toward</h2><p>Keep a private note to help you stay focused through the programme.</p></div>
        </div>
        <label className="ryst-profile-field ryst-profile-field-wide"><span>Learning goal</span><textarea name="learning_goal" defaultValue={profile.learning_goal || ''} maxLength={500} rows={3} placeholder="What would you like to be able to do by the end of your track?" /><small>Up to 500 characters.</small></label>
        <label className="ryst-profile-field ryst-profile-field-wide"><span>About you <small>(optional)</small></span><textarea name="bio" defaultValue={profile.bio || ''} maxLength={300} rows={3} placeholder="A few words about your interests or experience." /><small>Visible only to you for now · up to 300 characters.</small></label>
      </section>

      {state?.error ? <p className="ryst-alert" role="alert">{state.error}</p> : null}
      {state?.success ? <p className="ryst-profile-success" role="status"><Check size={16} aria-hidden="true" />{state.success}</p> : null}
      <div className="ryst-profile-save-row"><span>Your changes are private to your student account.</span><button className="ryst-primary-button" type="submit" disabled={pending}><Save size={16} aria-hidden="true" />{pending ? 'Saving profile…' : 'Save profile'}</button></div>
    </form>
  );
}
