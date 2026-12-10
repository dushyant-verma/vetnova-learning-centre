/**
 * VetNova Assistant — Dynamic CMS-Synchronized Chatbot Engine
 * Uses /programs (VETNOVA_LIVE_PROGRAMS / VETNOVA_28_PROGRAMS) and /batches as
 * single sources of truth. Never hardcodes dummy programmes or unverified claims.
 * Bilingual (English & Hindi) with preserved modal & contact integrations.
 */

(function () {
  'use strict';

  const state = {
    isOpen: false,
    history: [],
    conversationId: 'conv_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
    isTyping: false
  };

  let cachedProgramsPromise = null;

  function isHindiActive() {
    if (typeof window.getVetNovaLanguage === 'function') {
      return window.getVetNovaLanguage() === 'hi';
    }
    return document.documentElement.getAttribute('lang') === 'hi';
  }

  function resolveChatUrl(relPath) {
    if (!relPath) return '/';
    if (/^https?:\/\//i.test(relPath) || /^tel:/i.test(relPath) || /^mailto:/i.test(relPath)) {
      return relPath;
    }
    return relPath.startsWith('/') ? relPath : `/${relPath}`;
  }

  function isDummyProgramRecord(p) {
    if (!p || typeof p !== 'object') return true;
    if (typeof window.isVetNovaDummyProgram === 'function' && window.isVetNovaDummyProgram(p)) return true;
    if (p.status === 'Draft' || p.isDemo || p.isDummy) return true;
    const title = (p.title || '').trim();
    const slug = (p.slug || '').trim();
    const desc = (p.description || '').trim();
    if (!title || !slug) return true;
    if (/^(test|dummy|mock|sample|placeholder)\b/i.test(title)) return true;
    if (/^(test|dummy|mock|sample|placeholder)([-_]|$)/i.test(slug)) return true;
    if (/^(test|dummy|mock|sample|placeholder)$/i.test(desc)) return true;
    return false;
  }

  function sanitizeProgramList(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    return list.filter((p) => {
      if (isDummyProgramRecord(p)) return false;
      const slug = p.slug.toLowerCase().trim();
      if (seen.has(slug)) return false;
      seen.add(slug);
      return true;
    });
  }

  async function ensureProgramsData() {
    if (typeof window.getVetNovaAuthoritativePrograms === 'function') {
      const auth = sanitizeProgramList(window.getVetNovaAuthoritativePrograms());
      if (auth.length > 0) return auth;
    }

    if (Array.isArray(window.VETNOVA_LIVE_PROGRAMS) && window.VETNOVA_LIVE_PROGRAMS.length > 0) {
      const live = sanitizeProgramList(window.VETNOVA_LIVE_PROGRAMS);
      if (live.length > 0) return live;
    }

    if (!cachedProgramsPromise) {
      cachedProgramsPromise = (async () => {
        if (typeof window.getPrograms === 'function') {
          try {
            const fetched = sanitizeProgramList(await window.getPrograms({ status: 'Published' }));
            if (fetched.length > 0) return fetched;
          } catch (e) {
            // Fall through to local verified /programs dataset
          }
        }

        if (Array.isArray(window.VETNOVA_28_PROGRAMS) && window.VETNOVA_28_PROGRAMS.length > 0) {
          return sanitizeProgramList(window.VETNOVA_28_PROGRAMS);
        }

        // Load assets/js/programs-data.js on pages that don't include it directly
        await new Promise((resolve) => {
          const existing = document.querySelector('script[src*="programs-data.js"]');
          if (existing) {
            resolve();
            return;
          }
          const s = document.createElement('script');
          s.src = resolveChatUrl('assets/js/programs-data.js');
          s.onload = () => resolve();
          s.onerror = () => resolve();
          document.head.appendChild(s);
        });

        return sanitizeProgramList(window.VETNOVA_28_PROGRAMS || []);
      })();
    }

    return cachedProgramsPromise;
  }

  function programHasLevel(program, levelKey) {
    if (!program || !levelKey) return false;
    const lvl = levelKey.toLowerCase();
    const statusMap = program.syllabusStatusByLevel || {};
    const status = String(statusMap[lvl] || '').toLowerCase();
    if (['unavailable', 'hidden', 'none', 'not available'].includes(status)) return false;
    const topics = program.syllabus && Array.isArray(program.syllabus[lvl]) ? program.syllabus[lvl] : [];
    if (topics.length > 0) return true;
    if (status === 'available') return true;
    if (Array.isArray(program.levels) && program.levels.some((l) => String(l).toLowerCase().includes(lvl))) {
      return true;
    }
    return false;
  }

  function getAvailableLevelsForProgram(program) {
    return ['foundation', 'intermediate', 'advanced'].filter((lvl) => programHasLevel(program, lvl));
  }

  function formatLevelLabel(lvl, isHi) {
    if (lvl === 'foundation') return isHi ? 'फ़ाउंडेशन स्तर' : 'Foundation';
    if (lvl === 'intermediate') return isHi ? 'इंटरमीडिएट स्तर' : 'Intermediate';
    if (lvl === 'advanced') return isHi ? 'एडवांस्ड स्तर' : 'Advanced';
    return lvl;
  }

  function findProgramsByTopic(programs, topic) {
    const t = topic.toLowerCase();
    return programs.filter((p) => {
      const title = (p.title || '').toLowerCase();
      const cat = (p.category || '').toLowerCase();
      const desc = (p.description || '').toLowerCase();
      const slug = (p.slug || '').toLowerCase();

      if (t === 'surgery') {
        return cat.includes('surgery') || title.includes('surgery') || cat.includes('dentistry') || cat.includes('ophthalmology');
      }
      if (t === 'orthopaedics') {
        return title.includes('orthopaed') || slug.includes('orthopaed') || cat.includes('rehabilitation');
      }
      if (t === 'radiology') {
        return cat.includes('imaging') || cat.includes('pathology') || cat.includes('diagnostic') ||
          title.includes('imaging') || title.includes('pathology') || title.includes('laboratory') || title.includes('microbiology');
      }
      if (t === 'emergency') {
        return cat.includes('emergency') || cat.includes('anaesthesia') ||
          title.includes('emergency') || title.includes('critical care') || title.includes('anaesthesia');
      }
      if (t === 'medicine') {
        return cat.includes('medicine') || cat.includes('dermatology') || cat.includes('neurology') || cat.includes('oncology') ||
          cat.includes('endocrinology') || cat.includes('nutrition') || cat.includes('reproduction') || cat.includes('behaviour');
      }
      return title.includes(t) || cat.includes(t) || desc.includes(t);
    });
  }

  function findSpecificProgramsMentioned(programs, query) {
    const q = query.toLowerCase();
    return programs.filter((p) => {
      const title = (p.title || '').toLowerCase();
      const slugWords = (p.slug || '').toLowerCase().replace(/-/g, ' ');
      if (q.includes(title) || q.includes(slugWords)) return true;
      // Check distinct specialty nouns (> 4 chars, excluding broad/category nouns)
      const tokens = slugWords.split(' ').filter((w) => w.length > 4 && ![
        'veterinary', 'clinical', 'medicine', 'practice',
        'diagnostics', 'diagnostic', 'emergency', 'management', 'surgery'
      ].includes(w));
      return tokens.some((tok) => q.includes(tok));
    });
  }

  async function ensureBatchSummary(programs) {
    const catalogBySlug = new Map(programs.map((p) => [p.slug.toLowerCase(), p]));
    const legacyAliases = {
      'radiology-ultrasound': 'diagnostic-imaging',
      'emergency-medicine': 'emergency-and-critical-care'
    };

    let rawBatches = [];
    if (typeof window.getBatches === 'function') {
      try {
        const res = await window.getBatches();
        if (Array.isArray(res)) rawBatches = res;
      } catch (e) {
        // Fallback cleanly below
      }
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const upcoming = [];
    const ongoing = [];

    rawBatches.forEach((b) => {
      if (!b || typeof b !== 'object') return;
      const notes = (b.notes || '').trim();
      const bTitle = (b.batchTitle || '').trim();
      if (b.isDemo || b.isDummy || /^(test|dummy|sample|placeholder)\b/i.test(notes) || /^(test|dummy|sample|placeholder)\b/i.test(bTitle)) {
        return;
      }
      const rawSlug = (b.programSlug || '').toLowerCase().trim().replace(/\.html$/, '');
      const canonicalSlug = legacyAliases[rawSlug] || rawSlug;
      const match = catalogBySlug.get(canonicalSlug) ||
        programs.find((p) => (p.title || '').toLowerCase() === (b.programName || '').toLowerCase().trim());
      if (!match) return;

      const status = (b.status || '').toLowerCase().trim();
      if (status === 'completed' || status === 'archived' || status === 'cancelled') return;

      const norm = {
        title: match.title,
        slug: match.slug,
        duration: b.duration || match.duration || null,
        seatStatus: b.seatStatus || 'Admissions to Be Announced'
      };

      if (status === 'upcoming') {
        upcoming.push(norm);
      } else if (status === 'ongoing') {
        if (b.endDate) {
          const endD = new Date(b.endDate);
          if (!isNaN(endD.getTime()) && endD.getTime() < todayStart.getTime()) {
            return;
          }
        }
        ongoing.push(norm);
      }
    });

    // Sync with website fallback when CMS has no current upcoming entries
    if (upcoming.length === 0) {
      const sts = catalogBySlug.get('soft-tissue-surgery');
      if (sts) {
        upcoming.push({
          title: sts.title,
          slug: sts.slug,
          duration: sts.duration || null,
          seatStatus: 'Admissions to Be Announced'
        });
      }
    }

    return { upcoming, ongoing };
  }

  /**
   * Process user input query through Dynamic CMS Knowledge Engine
   */
  async function queryKnowledgeEngine(rawInput) {
    const query = rawInput.trim().toLowerCase();
    const isHi = isHindiActive();
    const programs = await ensureProgramsData();

    const ctaCounselling = isHi
      ? { label: 'निःशुल्क परामर्श सत्र बुक करें', action: 'counselling', link: resolveChatUrl('contact.html#contact-form') }
      : { label: 'Book Free Counselling Session', action: 'counselling', link: resolveChatUrl('contact.html#contact-form') };

    const ctaPrograms = isHi
      ? { label: 'सभी कार्यक्रम देखें', action: 'link', link: resolveChatUrl('programs.html') }
      : { label: 'Browse All Programmes', action: 'link', link: resolveChatUrl('programs.html') };

    const ctaFaculty = isHi
      ? { label: 'संकाय पृष्ठ देखें', action: 'link', link: resolveChatUrl('faculty.html') }
      : { label: 'View Faculty Page', action: 'link', link: resolveChatUrl('faculty.html') };

    const ctaPartnerships = isHi
      ? { label: 'वेटनोवा से जुड़ें', action: 'link', link: resolveChatUrl('partnerships.html') }
      : { label: 'Partner With VetNova', action: 'link', link: resolveChatUrl('partnerships.html') };

    const ctaContact = isHi
      ? { label: 'वेटनोवा से संपर्क करें', action: 'link', link: resolveChatUrl('contact.html') }
      : { label: 'Contact VetNova', action: 'link', link: resolveChatUrl('contact.html') };

    const formatProgramBullets = (list, levelParam) => {
      return list.map((p) => {
        const dur = p.duration ? ` (${p.duration})` : '';
        return `• **${p.title}**${dur}`;
      }).join('\n');
    };

    const buildProgramCtas = (list, levelParam) => {
      const suffix = levelParam ? `?level=${encodeURIComponent(levelParam)}` : '';
      return list.slice(0, 3).map((p) => ({
        label: p.title,
        action: 'link',
        link: resolveChatUrl(`${p.slug}.html${suffix}`)
      }));
    };

    // Detect single requested learning level (if user asks about all 3 together, show 3-level overview)
    const asksFoundation = /\bfoundation\b|fresh|intern|beginner|basic|फ़ाउंडेशन|स्नातक|इंटर्न/.test(query);
    const asksIntermediate = /\bintermediate\b|practis|practic|clinician|इंटरमीडिएट|अभ्यास/.test(query);
    const asksAdvanced = /\badvanced\b|specialist|masterclass|एडवांस्ड|विशेषज्ञ/.test(query);
    let requestedLevel = null;
    if ([asksFoundation, asksIntermediate, asksAdvanced].filter(Boolean).length === 1) {
      if (asksFoundation) requestedLevel = 'foundation';
      else if (asksIntermediate) requestedLevel = 'intermediate';
      else if (asksAdvanced) requestedLevel = 'advanced';
    }

    // 1. Batches & Schedule (reads real CMS / website batch state)
    if (query.includes('batch') || query.includes('ongoing') || query.includes('upcoming') || query.includes('schedule') ||
      query.includes('बैच') || query.includes('शेड्यूल') || query.includes('आगामी') || query.includes('तारीख')) {
      const { upcoming, ongoing } = await ensureBatchSummary(programs);
      const upcomingLines = upcoming.length > 0
        ? upcoming.map((b) => `• **${b.title}**${b.duration ? ` (${b.duration})` : ''} — Schedule to Be Announced • ${b.seatStatus}`).join('\n')
        : (isHi ? '• नए बैच जल्द ही शुरू होंगे।' : '• New batches will start soon. Upcoming schedules will be announced shortly.');

      const ongoingLines = ongoing.length > 0
        ? ongoing.map((b) => `• **${b.title}**${b.duration ? ` (${b.duration})` : ''} — Batch Currently in Progress`).join('\n')
        : (isHi ? '• नए बैच जल्द ही शुरू होंगे। आगामी शेड्यूल शीघ्र घोषित किए जाएंगे।' : '• New batches will start soon. Upcoming schedules will be announced shortly.');

      const ctas = [
        ...(upcoming[0] ? [{ label: upcoming[0].title, action: 'link', link: resolveChatUrl(`${upcoming[0].slug}.html`) }] : []),
        ctaCounselling,
        ctaContact
      ];

      return {
        reply: isHi
          ? `वर्तमान बैच स्थिति:\n\n**आगामी प्रैक्टिकल बैच:**\n${upcomingLines}\n\n**चालू बैच:**\n${ongoingLines}\n\nपुष्ट बैच विवरण के लिए कृपया हमारी प्रवेश टीम से संपर्क करें।`
          : `Here is our current practical training batch status:\n\n**Upcoming Batches:**\n${upcomingLines}\n\n**Ongoing Batches:**\n${ongoingLines}\n\nFor confirmed batch dates and seat notifications, please contact our admissions team.`,
        ctas
      };
    }

    // 2. Faculty Inquiries (respects hidden public faculty state)
    if (query.includes('faculty') || query.includes('teacher') || query.includes('trainer') || query.includes('instructor') || query.includes('mentor') ||
      query.includes('संकाय') || query.includes('शिक्षक') || query.includes('मेंटर')) {
      return {
        reply: isHi
          ? "संकाय प्रोफ़ाइल जल्द ही घोषित की जाएंगी। कार्यक्रम प्रशिक्षकों की जानकारी के लिए कृपया हमारी शैक्षणिक टीम से संपर्क करें।"
          : "Faculty profiles will be announced soon. Please contact our admissions team for the latest information about programme instructors.",
        ctas: [ctaFaculty, ctaCounselling, ctaContact]
      };
    }

    // 3. Fees / Pricing / Missing CMS financial data
    if (query.includes('fee') || query.includes('cost') || query.includes('price') || query.includes('tuition') || query.includes('charge') ||
      query.includes('शुल्क') || query.includes('फीस') || query.includes('कीमत')) {
      return {
        reply: isHi
          ? "कार्यक्रम शुल्क और बैच पंजीकरण विवरण के लिए कृपया हमारी प्रवेश टीम से संपर्क करें।"
          : "Please contact our admissions team for the latest information on programme fees and enrolment details.",
        ctas: [ctaCounselling, ctaContact, ctaPrograms]
      };
    }

    // 4. Direct Contact / Phone / WhatsApp
    if (query.includes('whatsapp') || query.includes('phone') || query.includes('call') || query.includes('mobile') || query.includes('contact number') || query.includes('helpline') ||
      query.includes('व्हाट्सएप') || query.includes('फोन') || query.includes('कॉल') || query.includes('नंबर')) {
      return {
        reply: isHi
          ? "वेटनोवा अकादमी का आधिकारिक संपर्क विवरण:\n\n📞 फोन: **+91 92725 61089**\n💬 व्हाट्सएप: **+91 92725 61089**\n✉️ ईमेल: contact@vetnovainstitute.com\n🕒 समय: सोम – शनि: सुबह 9:00 से शाम 6:00 तक"
          : "VetNova Training Institute Contact Details:\n\n📞 Phone: **+91 92725 61089**\n💬 WhatsApp: **+91 92725 61089**\n✉️ Email: contact@vetnovainstitute.com\n🕒 Office Hours: Mon – Sat: 9:00 AM – 6:00 PM",
        ctas: [
          { label: isHi ? 'व्हाट्सएप चैट शुरू करें' : 'Chat on WhatsApp', action: 'external', link: 'https://wa.me/919272561089' },
          { label: isHi ? 'कॉल करें' : 'Call Admissions', action: 'external', link: 'tel:+919272561089' },
          ctaContact
        ]
      };
    }

    // 5. Location / Campus / Address
    if (query.includes('location') || query.includes('address') || query.includes('pune') || query.includes('where') || query.includes('campus') || query.includes('direction') ||
      query.includes('स्थान') || query.includes('पता') || query.includes('पुणे') || query.includes('कहाँ') || query.includes('कैंपस')) {
      return {
        reply: isHi
          ? "वेटनोवा ट्रेनिंग इंस्टीट्यूट यहाँ स्थित है:\n\n📍 **गवाडे वाड़ी, वाघोली, पुणे, महाराष्ट्र 412207**\n🕒 खुला: सोम – शनि: सुबह 9:00 – शाम 6:00\n📞 फोन: +91 92725 61089"
          : "VetNova Training Institute is located at:\n\n📍 **Gavadewadi, Wagholi, Pune, Maharashtra 412207**\n🕒 Open Mon – Sat: 9:00 AM – 6:00 PM\n📞 Phone: +91 92725 61089",
        ctas: [
          { label: isHi ? 'दिशा-निर्देश (गूगल मैप्स)' : 'Get Directions (Google Maps)', action: 'external', link: 'https://maps.google.com/?q=Gavadewadi+Wagholi+Pune+Maharashtra+412207' },
          ctaContact
        ]
      };
    }

    // 6. Partnerships / Collaborations
    if (query.includes('partner') || query.includes('collaborat') || query.includes('sponso') || query.includes('hospital') ||
      query.includes('साझेदारी') || query.includes('पार्टनर') || query.includes('सहयोग')) {
      return {
        reply: isHi
          ? "वेटनोवा पशु चिकित्सालयों, उपकरण और डायग्नोस्टिक संगठनों तथा शैक्षणिक संस्थानों के साथ प्रशिक्षण और क्लिनिकल साझेदारी के लिए सहयोग करता है।"
          : "VetNova collaborates with veterinary hospitals, diagnostic and equipment partners, and academic institutions on structured training initiatives and industry collaborations.",
        ctas: [ctaPartnerships, ctaContact]
      };
    }

    // 7. Specific Programme / Duration / Specialty Queries (dynamically resolved from /programs CMS)
    const isDurationQuery = query.includes('duration') || query.includes('how long') || query.includes('days') || query.includes('hours') ||
      query.includes('अवधि') || query.includes('कितने दिन');

    const mentionedPrograms = findSpecificProgramsMentioned(programs, query);

    if (mentionedPrograms.length > 0) {
      const primary = mentionedPrograms[0];
      const availableLevels = getAvailableLevelsForProgram(primary);

      if (isDurationQuery) {
        const hasDuration = Boolean(primary.duration || primary.dailyDuration);
        if (!hasDuration) {
          return {
            reply: "Please contact our admissions team for the latest information.",
            ctas: [ctaCounselling, ctaContact]
          };
        }
        const durParts = [primary.duration, primary.dailyDuration || primary.courseLength].filter(Boolean).join(' • ');
        return {
          reply: isHi
            ? `**${primary.title}** की अवधि: **${durParts}**\n\nउपलब्ध स्तर: ${availableLevels.map((l) => formatLevelLabel(l, true)).join(', ')}`
            : `**${primary.title}** verified schedule details:\n• Duration: **${durParts}**\n• Available Levels: ${availableLevels.map((l) => formatLevelLabel(l, false)).join(', ')}`,
          ctas: [
            { label: primary.title, action: 'link', link: resolveChatUrl(`${primary.slug}.html${requestedLevel ? `?level=${requestedLevel}` : ''}`) },
            ctaCounselling
          ]
        };
      }

      if (requestedLevel) {
        if (!programHasLevel(primary, requestedLevel)) {
          return {
            reply: isHi
              ? `**${primary.title}** में वर्तमान में ${formatLevelLabel(requestedLevel, true)} पाठ्यक्रम उपलब्ध नहीं है। उपलब्ध स्तरों या अन्य जानकारी के लिए कृपया हमारी प्रवेश टीम से संपर्क करें।`
              : `**${primary.title}** does not currently offer a ${formatLevelLabel(requestedLevel, false)} curriculum track. Please contact our admissions team for the latest information.`,
            ctas: [ctaCounselling, ctaPrograms]
          };
        }
        const stageTitle = (primary.stageTitles && primary.stageTitles[requestedLevel]) || '';
        const durText = [primary.duration, primary.dailyDuration].filter(Boolean).join(' • ');
        return {
          reply: isHi
            ? `**${primary.title} — ${formatLevelLabel(requestedLevel, true)}**\n${stageTitle ? `• मॉड्यूल: ${stageTitle}\n` : ''}${durText ? `• अवधि: ${durText}\n` : ''}\n${primary.description || ''}`
            : `**${primary.title} — ${formatLevelLabel(requestedLevel, false)} Level**\n${stageTitle ? `• Focus: ${stageTitle}\n` : ''}${durText ? `• Duration: ${durText}\n` : ''}\n${primary.description || ''}`,
          ctas: [
            { label: `${primary.title} (${formatLevelLabel(requestedLevel, isHi)})`, action: 'link', link: resolveChatUrl(`${primary.slug}.html?level=${requestedLevel}`) },
            ctaCounselling
          ]
        };
      }

      return {
        reply: mentionedPrograms.map((p) => {
          const dur = [p.duration, p.dailyDuration].filter(Boolean).join(' • ');
          const lvls = getAvailableLevelsForProgram(p).map((l) => formatLevelLabel(l, isHi)).join(', ');
          return `**${p.title}**${dur ? ` (${dur})` : ''}\n${p.description ? `${p.description}\n` : ''}${lvls ? `• Levels: ${lvls}` : ''}`;
        }).join('\n\n'),
        ctas: [...buildProgramCtas(mentionedPrograms, null), ctaCounselling]
      };
    }

    // Topic-based dynamic filtering (Surgery, Orthopaedics, Radiology/Diagnostics, Emergency, Medicine)
    let matchedTopic = null;
    if (query.includes('surger') || query.includes('soft tissue') || query.includes('dentist') || query.includes('ophthalm') || query.includes('सर्जरी')) {
      matchedTopic = 'surgery';
    } else if (query.includes('orthopaed') || query.includes('orthoped') || query.includes('rehab') || query.includes('bone')) {
      matchedTopic = 'orthopaedics';
    } else if (query.includes('radiolog') || query.includes('imaging') || query.includes('ultrasound') || query.includes('x-ray') || query.includes('diagnostic') || query.includes('pathology') || query.includes('रेडियोलॉजी') || query.includes('डायग्नोस्टिक्स')) {
      matchedTopic = 'radiology';
    } else if (query.includes('emergen') || query.includes('critical care') || query.includes('icu') || query.includes('anaesthesia') || query.includes('anesthesia') || query.includes('आपातकालीन')) {
      matchedTopic = 'emergency';
    } else if (query.includes('medicine') || query.includes('dermatolog') || query.includes('cardiol') || query.includes('neurolog') || query.includes('feline') || query.includes('oncolog')) {
      matchedTopic = 'medicine';
    }

    if (matchedTopic) {
      let topicMatches = findProgramsByTopic(programs, matchedTopic);
      if (requestedLevel) {
        topicMatches = topicMatches.filter((p) => programHasLevel(p, requestedLevel));
      }
      if (topicMatches.length === 0) {
        return {
          reply: "Please contact our admissions team for the latest information.",
          ctas: [ctaPrograms, ctaCounselling, ctaContact]
        };
      }
      const lvlSuffix = requestedLevel ? ` (${formatLevelLabel(requestedLevel, isHi)})` : '';
      return {
        reply: isHi
          ? `आपके चयन के अनुसार वास्तविक उपलब्ध कार्यक्रम${lvlSuffix}:\n\n${formatProgramBullets(topicMatches, requestedLevel)}`
          : `Here are our verified programmes matching your selection${lvlSuffix}:\n\n${formatProgramBullets(topicMatches, requestedLevel)}`,
        ctas: [...buildProgramCtas(topicMatches, requestedLevel), ctaPrograms]
      };
    }

    // 8. Pet Parents / First Aid Query
    if (query.includes('pet parent') || query.includes('pet owner') || query.includes('first aid') || query.includes('rescuer') || query.includes('cpr')) {
      return {
        reply: isHi
          ? "**Pet Parents, Rescuers and Foster Carers** के लिए हमारी पेट फर्स्ट एड कार्यशाला सामान्य आपात स्थितियों को पहचानने, सुरक्षित प्राथमिक सहायता देने और समय पर पशु चिकित्सा देखभाल लेने में मदद करती है।"
          : "For **Pet Parents, Rescuers and Foster Carers**, our Pet First Aid Workshop covers how to recognise common pet emergencies, provide safe initial response, and seek timely veterinary care.",
        ctas: [
          { label: 'Explore Pet First Aid Workshop', action: 'link', link: resolveChatUrl('for/pet-parents') },
          ctaCounselling
        ]
      };
    }

    // 9. Duration query without specific programme name
    if (isDurationQuery) {
      const verifiedWithDur = programs.filter((p) => p.duration);
      if (verifiedWithDur.length === 0) {
        return {
          reply: "Please contact our admissions team for the latest information.",
          ctas: [ctaCounselling, ctaContact]
        };
      }
      const uniqueDurs = [...new Set(verifiedWithDur.map((p) => [p.duration, p.dailyDuration].filter(Boolean).join(' • ')))];
      return {
        reply: isHi
          ? `हमारे /programs कैटलॉग के अनुसार सत्यापित कार्यक्रम अवधि: **${uniqueDurs.join(' / ')}**।\n\nकिसी विशिष्ट कार्यक्रम के विवरण के लिए उसका नाम पूछें या सभी कार्यक्रम देखें।`
          : `Verified schedule durations across our ${programs.length} listed programmes on /programs: **${uniqueDurs.join(' / ')}**.\n\nAsk about a specific programme to check its exact duration and available learning levels.`,
        ctas: [ctaPrograms, ctaCounselling]
      };
    }

    // 10. General Learning Level Guidance (Foundation / Intermediate / Advanced)
    if (requestedLevel || query.includes('level') || query.includes('right for me') || query.includes('which programme') || query.includes('which program') || query.includes('सही') || query.includes('स्तर')) {
      if (requestedLevel) {
        const levelPrograms = programs.filter((p) => programHasLevel(p, requestedLevel));
        if (levelPrograms.length === 0) {
          return {
            reply: "Please contact our admissions team for the latest information.",
            ctas: [ctaCounselling, ctaPrograms]
          };
        }
        const preview = levelPrograms.slice(0, 6);
        return {
          reply: isHi
            ? `**${formatLevelLabel(requestedLevel, true)}** के लिए **${levelPrograms.length}** सत्यापित कार्यक्रम उपलब्ध हैं:\n\n${formatProgramBullets(preview, requestedLevel)}${levelPrograms.length > 6 ? `\n• ...और ${levelPrograms.length - 6} अन्य` : ''}`
            : `We offer **${levelPrograms.length}** programmes with **${formatLevelLabel(requestedLevel, false)}** level curriculum:\n\n${formatProgramBullets(preview, requestedLevel)}${levelPrograms.length > 6 ? `\n• ...and ${levelPrograms.length - 6} more on the Programmes page` : ''}`,
          ctas: [
            { label: `Explore ${formatLevelLabel(requestedLevel, false)} Programmes`, action: 'link', link: resolveChatUrl(`programs.html?level=${requestedLevel}`) },
            ctaCounselling
          ]
        };
      }

      return {
        reply: isHi
          ? "हमारी सभी क्लिनिकल विशेषज्ञताएँ आपके अनुभव के आधार पर तीन स्तरों में व्यवस्थित हैं:\n\n• **फ़ाउंडेशन स्तर** — नए स्नातकों और इंटर्न के लिए\n• **इंटरमीडिएट स्तर** — अभ्यास करने वाले पशु चिकित्सकों के लिए\n• **एडवांस्ड स्तर** — अनुभवी चिकित्सकों और विशेषज्ञों के लिए\n\nआप किस क्लिनिकल क्षेत्र या स्तर के बारे में जानना चाहते हैं?"
          : "VetNova clinical programmes are structured across three learning levels:\n\n• **Foundation Level** — for veterinary students, interns & fresh graduates\n• **Intermediate Level** — for practising veterinarians\n• **Advanced Level** — for experienced vets & specialists\n\nTell me a specialty (e.g. Surgery, Diagnostic Imaging, Emergency) or a level, and I'll match you with the exact programmes.",
        ctas: [
          ctaPrograms,
          { label: 'Programme Finder', action: 'link', link: resolveChatUrl('index.html#quiz-section') },
          ctaCounselling
        ]
      };
    }

    // 11. All Available Programmes Overview (100% dynamic from /programs)
    if (query.includes('program') || query.includes('course') || query.includes('offer') || query.includes('catalog') || query.includes('list') ||
      query.includes('कार्यक्रम') || query.includes('पाठ्यक्रम') || query.includes('कोर्स') || query.includes('सूची')) {
      if (programs.length === 0) {
        return {
          reply: "Please contact our admissions team for the latest information.",
          ctas: [ctaPrograms, ctaCounselling]
        };
      }
      const categories = [...new Set(programs.map((p) => (p.category || '').trim()).filter(Boolean))];
      const featuredSample = programs.slice(0, 6);
      return {
        reply: isHi
          ? `वेटनोवा **${programs.length}** सत्यापित पशु चिकित्सा क्लिनिकल कार्यक्रम प्रदान करता है (${categories.length} विशेषज्ञता क्षेत्रों में):\n\n${formatProgramBullets(featuredSample, null)}${programs.length > 6 ? `\n• ...और ${programs.length - 6} अन्य कार्यक्रम` : ''}\n\nसंपूर्ण सूची देखने के लिए सभी कार्यक्रम पृष्ठ पर जाएं।`
          : `VetNova offers **${programs.length}** clinical veterinary programmes across ${categories.length} specialties on our Programmes directory:\n\n${formatProgramBullets(featuredSample, null)}${programs.length > 6 ? `\n• ...and ${programs.length - 6} more programmes available` : ''}\n\nYou can also ask me about a specific area such as Surgery, Radiology/Diagnostics, Emergency Care, or Internal Medicine.`,
        ctas: [ctaPrograms, ctaCounselling]
      };
    }

    // 12. Book Counselling / Admissions / Eligibility
    if (query.includes('counsel') || query.includes('apply') || query.includes('admit') || query.includes('enroll') || query.includes('book') ||
      query.includes('who can') || query.includes('eligibl') || query.includes('qualification') ||
      query.includes('परामर्श') || query.includes('आवेदन') || query.includes('दाखिला') || query.includes('प्रवेश') || query.includes('पात्रता')) {
      return {
        reply: isHi
          ? "वेटनोवा क्लिनिकल कार्यक्रम पशु चिकित्सा छात्रों, इंटर्न, नए स्नातकों और अभ्यास करने वाले पशु चिकित्सकों के लिए हैं। कार्यक्रम चयन और प्रवेश सहायता के लिए आप हमारी प्रवेश टीम के साथ 1-ऑन-1 परामर्श सत्र बुक कर सकते हैं।"
          : "VetNova clinical programmes are structured for veterinary students, fresh graduates, practising veterinarians, and specialists, alongside Pet First Aid workshops for pet parents and rescuers.\n\nBook a 1-on-1 counselling session or contact our admissions team for guidance.",
        ctas: [ctaCounselling, ctaContact, ctaPrograms]
      };
    }

    // 13. Strict Honest Fallback
    return {
      reply: isHi
        ? "नवीनतम जानकारी के लिए कृपया हमारी प्रवेश टीम से संपर्क करें।"
        : "Please contact our admissions team for the latest information.",
      ctas: [ctaCounselling, ctaContact, ctaPrograms]
    };
  }

  /**
   * Main Chatbot Initializer
   */
  function initVetNovaChatbot() {
    const chatbotWrap = document.getElementById('vetnova-chatbot');
    const launcherBtn = document.getElementById('chatbot-launcher-btn');
    const chatPanel = document.getElementById('chatbot-panel');
    const closeBtn = document.getElementById('chatbot-close-btn');
    const inputForm = document.getElementById('chatbot-input-form');
    const inputField = document.getElementById('chatbot-input-field');
    const messagesContainer = document.getElementById('chatbot-messages');
    const chipsContainer = document.getElementById('chatbot-chips');

    if (!chatbotWrap || !launcherBtn || !chatPanel) return;

    if (launcherBtn.dataset.initialized === 'true') return;
    launcherBtn.dataset.initialized = 'true';

    function openChatbot() {
      state.isOpen = true;
      chatPanel.classList.add('is-open');
      chatPanel.setAttribute('aria-hidden', 'false');
      launcherBtn.setAttribute('aria-expanded', 'true');
      // Warm programmes dataset silently once opened
      ensureProgramsData();
      if (inputField) inputField.focus();
    }

    function closeChatbot() {
      state.isOpen = false;
      chatPanel.classList.remove('is-open');
      chatPanel.setAttribute('aria-hidden', 'true');
      launcherBtn.setAttribute('aria-expanded', 'false');
      launcherBtn.focus();
    }

    function toggleChatbot() {
      if (state.isOpen) {
        closeChatbot();
      } else {
        openChatbot();
      }
    }

    launcherBtn.addEventListener('click', toggleChatbot);
    if (closeBtn) closeBtn.addEventListener('click', closeChatbot);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.isOpen) {
        closeChatbot();
      }
    });

    function formatMessageText(text) {
      if (!text) return '';
      let formatted = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      formatted = formatted.replace(/^• (.*$)/gim, '<li class="chat-bullet-item">$1</li>');
      formatted = formatted.replace(/\n/g, '<br>');

      return formatted;
    }

    function appendMessage(sender, text, ctas = []) {
      if (!messagesContainer) return;

      const msgDiv = document.createElement('div');
      msgDiv.className = `chat-msg chat-msg-${sender}`;

      const textDiv = document.createElement('div');
      textDiv.className = 'chat-msg-bubble';
      textDiv.innerHTML = formatMessageText(text);
      msgDiv.appendChild(textDiv);

      if (ctas && ctas.length > 0) {
        const ctaWrap = document.createElement('div');
        ctaWrap.className = 'chat-msg-actions';
        ctas.forEach((cta) => {
          const btn = document.createElement('a');
          btn.className = 'chat-action-btn';
          btn.href = cta.link || '#';
          btn.textContent = cta.label;

          if (cta.action === 'counselling') {
            btn.classList.add('btn-counselling-modal');
            btn.addEventListener('click', (e) => {
              e.preventDefault();
              if (typeof window.openCounsellingModal === 'function') {
                window.openCounsellingModal({ source: 'Chatbot Counselling CTA' });
                return;
              }
              const modal = document.getElementById('enquiry-modal');
              if (modal) {
                modal.classList.add('active', 'open');
                document.body.style.overflow = 'hidden';
              } else {
                window.location.href = resolveChatUrl('contact.html#contact-form');
              }
            });
          } else if (cta.action === 'external') {
            btn.target = '_blank';
            btn.rel = 'noopener noreferrer';
          }

          ctaWrap.appendChild(btn);
        });
        msgDiv.appendChild(ctaWrap);
      }

      messagesContainer.appendChild(msgDiv);
      messagesContainer.scrollTop = messagesContainer.scrollHeight;

      state.history.push({ sender, text });
    }

    function showTypingIndicator() {
      if (!messagesContainer) return null;
      state.isTyping = true;
      const typingDiv = document.createElement('div');
      typingDiv.className = 'chat-msg chat-msg-assistant typing-indicator-msg';
      typingDiv.id = 'chat-typing-indicator';
      typingDiv.innerHTML = `
        <div class="chat-msg-bubble typing-bubble">
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
        </div>
      `;
      messagesContainer.appendChild(typingDiv);
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
      return typingDiv;
    }

    function removeTypingIndicator() {
      state.isTyping = false;
      const indicator = document.getElementById('chat-typing-indicator');
      if (indicator) indicator.remove();
    }

    async function handleUserSend(text) {
      if (!text || !text.trim() || state.isTyping) return;
      const cleanText = text.trim();

      if (chipsContainer) {
        chipsContainer.style.display = 'none';
      }

      appendMessage('user', cleanText);
      if (inputField) inputField.value = '';

      showTypingIndicator();

      try {
        await new Promise((res) => setTimeout(res, 260));
        const response = await queryKnowledgeEngine(cleanText);
        removeTypingIndicator();
        appendMessage('assistant', response.reply, response.ctas);
      } catch (err) {
        removeTypingIndicator();
        const isHi = isHindiActive();
        appendMessage(
          'assistant',
          isHi
            ? 'नवीनतम जानकारी के लिए कृपया हमारी प्रवेश टीम से संपर्क करें।'
            : 'Please contact our admissions team for the latest information.',
          [{ label: isHi ? 'निःशुल्क परामर्श सत्र बुक करें' : 'Book Free Counselling Session', action: 'counselling', link: resolveChatUrl('contact.html#contact-form') }]
        );
      }
    }

    if (inputForm) {
      inputForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (inputField) {
          handleUserSend(inputField.value);
        }
      });
    }

    if (inputField) {
      inputField.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleUserSend(inputField.value);
        }
      });
    }

    if (chipsContainer) {
      chipsContainer.querySelectorAll('.chip-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const questionText = btn.dataset.question || btn.textContent;
          handleUserSend(questionText);
        });
      });
    }

    window.addEventListener('vetnova:langchange', (e) => {
      const isHi = e.detail && e.detail.lang === 'hi';
      const launcherText = launcherBtn.querySelector('.launcher-text');
      if (launcherText) {
        launcherText.textContent = isHi ? 'वेटनोवा से पूछें' : 'Ask VetNova';
      }

      const titleEl = chatPanel.querySelector('.chatbot-title');
      if (titleEl) {
        titleEl.textContent = isHi ? 'वेटनोवा सहायक' : 'VetNova Assistant';
      }

      const statusEl = chatPanel.querySelector('.chatbot-status');
      if (statusEl) {
        statusEl.textContent = isHi ? 'ऑनलाइन • त्वरित सहायता' : 'Online • Instant Support';
      }

      if (inputField) {
        inputField.placeholder = isHi ? 'अपना प्रश्न यहाँ लिखें...' : 'Type your question...';
        inputField.setAttribute('aria-label', isHi ? 'अपना प्रश्न यहाँ लिखें' : 'Type your question');
      }

      if (chipsContainer && (!state.history || state.history.length === 0)) {
        const chipData = isHi ? [
          { q: 'आप कौन से कार्यक्रम पेश करते हैं?', text: 'सभी उपलब्ध कार्यक्रम दिखाएँ' },
          { q: 'सर्जरी कार्यक्रम दिखाएँ', text: 'सर्जरी कार्यक्रम' },
          { q: 'रेडियोलॉजी और डायग्नोस्टिक्स कार्यक्रम दिखाएँ', text: 'रेडियोलॉजी और डायग्नोस्टिक्स' },
          { q: 'आपातकालीन और गहन चिकित्सा कार्यक्रम दिखाएँ', text: 'आपातकालीन एवं गहन चिकित्सा' },
          { q: 'फ़ाउंडेशन, इंटरमीडिएट और एडवांस्ड स्तर क्या हैं?', text: 'सीखने के स्तर (Foundation–Advanced)' },
          { q: 'आगामी और चालू बैच कौन से हैं?', text: 'आगामी एवं चालू बैच' },
          { q: 'वेटनोवा कहाँ स्थित है?', text: 'वेटनोवा कहाँ स्थित है?' },
          { q: 'परामर्श सत्र बुक करें', text: 'परामर्श एवं प्रवेश' }
        ] : [
          { q: 'What programmes do you offer?', text: 'All available programmes' },
          { q: 'Show Surgery programmes', text: 'Surgery programmes' },
          { q: 'Show Radiology and Diagnostics programmes', text: 'Radiology & Diagnostics' },
          { q: 'Show Emergency and Critical Care programmes', text: 'Emergency & Critical Care' },
          { q: 'Tell me about Foundation, Intermediate and Advanced levels', text: 'Foundation, Intermediate & Advanced levels' },
          { q: 'What are the upcoming and ongoing batches?', text: 'Upcoming & ongoing batches' },
          { q: 'What are the programme durations?', text: 'Programme durations' },
          { q: 'Book a counselling session', text: 'Counselling & admissions' }
        ];

        const chipBtns = chipsContainer.querySelectorAll('.chip-btn');
        chipBtns.forEach((btn, idx) => {
          if (chipData[idx]) {
            btn.dataset.question = chipData[idx].q;
            btn.textContent = chipData[idx].text;
          }
        });
      }
    });
  }

  // Export query helper for automated validation / external use
  window.queryVetNovaChatbot = queryKnowledgeEngine;
  window.initVetNovaChatbot = initVetNovaChatbot;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVetNovaChatbot);
  } else {
    initVetNovaChatbot();
  }
})();
