import { PageHeader } from '@/components/PageHeader'

export const metadata = { title: 'Privacy Policy · Memorioso' }

const PrivacyPage = () => {
    return (
        <>
            <PageHeader title="Privacy Policy" />
  
        <section className="space-y-8 text-base leading-relaxed">
          <div>
            <h2 className="mb-2 text-lg font-semibold">1. Anonymous Creation</h2>
            <p>
              Our platform is designed with creator privacy as a core principle. We never collect or store real names of our users.
              All creative works are published under pseudonyms or usernames of your choice.
            </p>
          </div>
  
          <div>
            <h2 className="mb-2 text-lg font-semibold">2. Information We Collect</h2>
            <p>We collect and store:</p>
            <ul className="ml-5 mt-2 list-disc space-y-1">
              <li>An anonymous username that is application-specific and cannot be traced back to you</li>
              <li>Optionally, an email address for account recovery and important updates</li>
              <li>Content you create and share on the platform</li>
              <li>Basic usage analytics (such as page views and feature usage)</li>
            </ul>
          </div>
  
          <div>
            <h2 className="mb-2 text-lg font-semibold">3. How We Use Your Information</h2>
            <p>Your information is used to:</p>
            <ul className="ml-5 mt-2 list-disc space-y-1">
              <li>Maintain and secure your account</li>
              <li>Display your creative works</li>
              <li>Share essential service updates</li>
              <li>Improve platform functionality</li>
            </ul>
          </div>
  
          <div>
            <h2 className="mb-2 text-lg font-semibold">4. Data Protection</h2>
            <p>
              We implement industry-standard security measures to protect your data.
              If you decide to share it with us, your email address is encrypted, and we never share your personal information with third parties
              without your explicit consent.
            </p>
          </div>
  
          <div>
            <h2 className="mb-2 text-lg font-semibold">5. Your Rights</h2>
            <p>You have the right to:</p>
            <ul className="ml-5 mt-2 list-disc space-y-1">
              <li>Delete your account and associated data</li>
              <li>Export your creative works</li>
              <li>Update your account information</li>
              <li>Request information about your data</li>
            </ul>
          </div>
  
          <div>
            <h2 className="mb-2 text-lg font-semibold">6. Updates to Privacy Policy</h2>
            <p>
              We may update this privacy policy as needed. Users will be notified of significant changes
              via their registered email address.
            </p>
          </div>
        </section>
      </>
    )
  }
  
  export default PrivacyPage
