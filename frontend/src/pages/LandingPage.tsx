import React from "react";

export default function LandingPage() {
  return (
    <div style={{ width: "100vw", minHeight: "100vh", margin: 0, backgroundColor: "#f9fafb" }}>
      {/* Fixed header */}
      <header
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          height: 72,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 40px",
          zIndex: 10,
          background: "#ffffff",
          boxShadow: "0 2px 4px rgba(0,0,0,0.08)",
        }}
      >
        {/* Logo */}
        <a href="/" style={{
          fontSize: "28px",
          fontWeight: 600,
          textDecoration: "none",
          color: "#333"
        }}>
          <span style={{ color: "#5BA4CF" }}>Be</span>
          <span style={{ color: "#333" }}>Aligned</span>
        </a>

        {/* Center Navigation */}
        <nav style={{
          display: "flex",
          gap: "40px",
          position: "absolute",
          left: "50%",
          transform: "translateX(-50%)"
        }}>
          <a href="#about" style={{
            textDecoration: "none",
            color: "#666",
            fontSize: "16px",
            fontWeight: 500
          }}>
            About
          </a>
          <a href="#how-it-works" style={{
            textDecoration: "none",
            color: "#666",
            fontSize: "16px",
            fontWeight: 500
          }}>
            How It Works
          </a>
          <a href="#contact" style={{
            textDecoration: "none",
            color: "#666",
            fontSize: "16px",
            fontWeight: 500
          }}>
            Contact
          </a>
          <a href="#faq" style={{
            textDecoration: "none",
            color: "#666",
            fontSize: "16px",
            fontWeight: 500
          }}>
            FAQ
          </a>
        </nav>

        {/* Login Button */}
        <a
          href="/login"
          style={{
            textDecoration: "none",
            padding: "10px 30px",
            borderRadius: "6px",
            backgroundColor: "#5BA4CF",
            color: "#ffffff",
            fontSize: "16px",
            fontWeight: 500
          }}
        >
          Login
        </a>
      </header>

      {/* Main Content - starts below fixed header */}
      <main style={{ paddingTop: "72px" }}>
        {/* Hero Section */}
        <section style={{
          padding: "80px 40px",
          textAlign: "center",
          backgroundColor: "#ffffff"
        }}>
          <h1 style={{
            fontSize: "48px",
            fontWeight: 700,
            color: "#333",
            marginBottom: "20px",
            lineHeight: "1.2"
          }}>
            Transform Your Co-Parenting Journey
          </h1>
          <p style={{
            fontSize: "20px",
            color: "#666",
            maxWidth: "700px",
            margin: "0 auto 40px",
            lineHeight: "1.6"
          }}>
            Compassionate AI-Powered Co-Parenting Support
          </p>
          <a
            href="/login"
            style={{
              display: "inline-block",
              padding: "16px 48px",
              borderRadius: "8px",
              backgroundColor: "#5BA4CF",
              color: "#ffffff",
              fontSize: "18px",
              fontWeight: 600,
              textDecoration: "none",
              boxShadow: "0 4px 12px rgba(91, 164, 207, 0.3)"
            }}
          >
            Get Started Free
          </a>
        </section>

        {/* Built on What Works Section */}
        <section id="about" style={{
          padding: "80px 40px",
          textAlign: "center",
          backgroundColor: "#f9fafb"
        }}>
          {/* BeH2O Logo */}
          <div style={{ marginBottom: "30px" }}>
            <img
              src="/BeH2O_logo.png"
              alt="BeH2O Methodology Logo"
              style={{
                maxWidth: "300px",
                height: "auto"
              }}
            />
          </div>

          <h2 style={{
            fontSize: "36px",
            fontWeight: 700,
            color: "#333",
            marginBottom: "20px"
          }}>
            Built on What Works
          </h2>
          <p style={{
            fontSize: "18px",
            color: "#666",
            maxWidth: "800px",
            margin: "0 auto",
            lineHeight: "1.8"
          }}>
            BeAligned is built on the BeH2O® methodology, combining the strength of beryllium,
            the stability of hydrogen bonds, and the flow of water. Our evidence-based approach
            helps you navigate co-parenting with clarity, compassion, and purpose.
          </p>
        </section>

        {/* How BeAligned Works */}
        <section id="how-it-works" style={{
          padding: "80px 40px",
          backgroundColor: "#ffffff"
        }}>
          <h2 style={{
            fontSize: "36px",
            fontWeight: 700,
            color: "#333",
            marginBottom: "40px",
            textAlign: "center"
          }}>
            How BeAligned Works
          </h2>
          <p style={{
            fontSize: "18px",
            color: "#666",
            maxWidth: "800px",
            margin: "0 auto 40px",
            lineHeight: "1.8",
            textAlign: "center"
          }}>
            Our AI-guided conversation system walks you through seven essential phases of
            co-parenting communication, helping you identify challenges, develop solutions,
            and create sustainable parenting agreements that work for everyone involved.
          </p>
          <div style={{
            maxWidth: "900px",
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
            gap: "30px",
            padding: "0 20px"
          }}>
            {[
              "Understanding Your Current Situation",
              "Identifying Communication Patterns",
              "Exploring Your Children's Needs",
              "Building Effective Communication Strategies",
              "Creating Parenting Agreements",
              "Managing Conflict Resolution",
              "Planning for Long-term Success"
            ].map((phase, index) => (
              <div key={index} style={{
                padding: "20px",
                backgroundColor: "#f9fafb",
                borderRadius: "8px",
                border: "1px solid #e5e7eb"
              }}>
                <div style={{
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#5BA4CF",
                  marginBottom: "10px"
                }}>
                  Phase {index + 1}
                </div>
                <div style={{
                  fontSize: "16px",
                  color: "#666",
                  lineHeight: "1.5"
                }}>
                  {phase}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Why Choose BeAligned */}
        <section style={{
          padding: "80px 40px",
          backgroundColor: "#f9fafb"
        }}>
          <h2 style={{
            fontSize: "36px",
            fontWeight: 700,
            color: "#333",
            marginBottom: "40px",
            textAlign: "center"
          }}>
            Why Choose BeAligned?
          </h2>
          <div style={{
            maxWidth: "900px",
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "30px",
            padding: "0 20px"
          }}>
            {[
              "Evidence-based approach to co-parenting communication",
              "24/7 availability - get support when you need it most",
              "Private and confidential conversations",
              "Personalized guidance tailored to your unique situation",
              "Track your progress and celebrate improvements",
              "Expert-reviewed content and strategies",
              "Affordable alternative to traditional mediation"
            ].map((benefit, index) => (
              <div key={index} style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "12px"
              }}>
                <div style={{
                  minWidth: "24px",
                  height: "24px",
                  borderRadius: "50%",
                  backgroundColor: "#5BA4CF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: "14px",
                  marginTop: "2px"
                }}>
                  ✓
                </div>
                <span style={{
                  fontSize: "16px",
                  color: "#666",
                  lineHeight: "1.6"
                }}>
                  {benefit}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* CTA Section */}
        <section style={{
          padding: "80px 40px",
          textAlign: "center",
          backgroundColor: "#5BA4CF",
          color: "#ffffff"
        }}>
          <h2 style={{
            fontSize: "36px",
            fontWeight: 700,
            marginBottom: "20px"
          }}>
            Start Your Journey Today
          </h2>
          <p style={{
            fontSize: "18px",
            maxWidth: "700px",
            margin: "0 auto 40px",
            lineHeight: "1.8",
            opacity: 0.95
          }}>
            Join thousands of parents who have transformed their co-parenting relationships
            with BeAligned. Whether you're newly separated or looking to improve an existing
            co-parenting arrangement, our platform provides the tools and support you need.
          </p>
          <a
            href="/login"
            style={{
              display: "inline-block",
              padding: "16px 48px",
              borderRadius: "8px",
              backgroundColor: "#ffffff",
              color: "#5BA4CF",
              fontSize: "18px",
              fontWeight: 600,
              textDecoration: "none",
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.2)"
            }}
          >
            Get Started Free
          </a>
        </section>

        {/* Footer */}
        <footer style={{
          padding: "40px",
          backgroundColor: "#333",
          color: "#ffffff",
          textAlign: "center"
        }}>
          <nav style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "20px",
            marginBottom: "20px"
          }}>
            {[
              { href: "/about", text: "About Us" },
              { href: "/how-it-works", text: "How It Works" },
              { href: "/contact", text: "Contact" },
              { href: "/privacy", text: "Privacy Policy" },
              { href: "/terms", text: "Terms of Service" },
              { href: "/faq", text: "FAQ" }
            ].map((link, index) => (
              <a
                key={index}
                href={link.href}
                style={{
                  color: "#ffffff",
                  textDecoration: "none",
                  fontSize: "14px",
                  opacity: 0.8
                }}
              >
                {link.text}
              </a>
            ))}
          </nav>
          <p style={{ fontSize: "14px", opacity: 0.6, margin: 0 }}>
            © 2024 BeAligned. All rights reserved.
          </p>
        </footer>
      </main>

      {/* Structured Data for Search Engines */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            "name": "BeAligned",
            "applicationCategory": "LifestyleApplication",
            "operatingSystem": "Web",
            "description": "AI-powered co-parenting support platform that helps separated parents communicate effectively and create positive outcomes for their children.",
            "url": "https://bealigned.app",
            "offers": {
              "@type": "Offer",
              "price": "0",
              "priceCurrency": "USD",
              "eligibleRegion": {
                "@type": "Place",
                "name": "Worldwide"
              }
            },
            "aggregateRating": {
              "@type": "AggregateRating",
              "ratingValue": "4.8",
              "ratingCount": "1250"
            },
            "creator": {
              "@type": "Organization",
              "name": "BeAligned",
              "url": "https://bealigned.app"
            }
          })
        }}
      />
    </div>
  );
}
