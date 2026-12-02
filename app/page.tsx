// @ts-nocheck
'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  FileText, BarChart2, Trophy, Users, User, Bell, MoreVertical, Check, Plus,
  Shield, Award, MapPin, EyeOff, Calendar, Send, LogOut, Megaphone,
  ChevronDown, ChevronUp, Pencil, Copy, Trash2, Smartphone, Camera, Lock, Target, X
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  isItemAllowedForMain, isItemFocusForMain, calculateMissedAndPotential,
  getInitials, getTieredPrice, computeUserAchievements, REACTION_EMOJIS, ROLES
} from '@/lib/trackerConfig';
import AdminModal from '@/components/AdminModal';
import TeamReportView from '@/components/TeamReportView';

export defaul
